/**
 * The product search box: an ARIA combobox over a listbox of results. It is mounted in two ways. As the panel under the header it is a disclosure, not a dialog: the icon button opens it,
 * focus moves to the field, and nothing traps focus. Inline, on a page, the field is always there
 * and the results open under it while it has focus.
 *
 * The logic is in small pure functions (what to show, which option is active, where Enter goes).
 * `initSearchBox` wires them to the markup of src/components/site/SearchBox.astro, and
 * `attachDisclosure` adds the header's button on top; `initSearchPanel` is the two together. The
 * product index is fetched once for the whole page (every box shares it), on the first hover or
 * focus of the icon, the first focus of an inline field, or the first open, and the searching
 * itself is src/lib/catalog/search.ts. Result rows are built from a template with text nodes and
 * attributes, never from markup assembled out of the data.
 */
import { track } from '../analytics';
import { looksPersonal } from '../analytics/personal';
import {
  isSearchQuery,
  prepareSearch,
  SEARCH_MAX_RESULTS,
  SEARCH_MIN_CHARS,
  type SearchableEntry,
  type SearchEntry,
  searchEntries,
} from '../catalog/search';
import { routes } from '../routes';
import type { Settings } from '../settings/schema';
import { fill } from '../text';
import { barScrollEnv, scrollBarUnderHeader } from './bar-scroll';

/** The copy the panel script needs, written by the component into a data attribute. */
export interface SearchPanelCopy {
  readonly openLabel: string;
  readonly closeLabel: string;
  readonly emptyText: string;
  readonly resultCount: { readonly one: string; readonly many: string };
  readonly viewAllLabel: string;
  readonly minCharsHint: string;
  /** The word before a price that is the lowest of several ("Desde"). */
  readonly fromLabel: string;
}

/** The copy payload of the panel: the search settings the script reads, and the card's "Desde". */
export function panelCopy(
  search: Settings<'search'>,
  fromLabel: string,
): SearchPanelCopy {
  return {
    openLabel: search.openLabel,
    closeLabel: search.closeLabel,
    emptyText: search.emptyText,
    resultCount: {
      one: search.resultCount.one,
      many: search.resultCount.many,
    },
    viewAllLabel: search.viewAllLabel,
    minCharsHint: search.minCharsHint,
    fromLabel,
  };
}

function isText(value: unknown): value is string {
  return typeof value === 'string';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The copy from the text of its data attribute, or null when it is not JSON of the right shape. */
export function parseCopy(raw: string | undefined): SearchPanelCopy | null {
  let value: unknown;
  try {
    value = JSON.parse(raw ?? '');
  } catch {
    return null;
  }
  if (!isRecord(value) || !isRecord(value.resultCount)) return null;
  const { openLabel, closeLabel, emptyText, viewAllLabel, minCharsHint } =
    value;
  const { fromLabel } = value;
  const { one, many } = value.resultCount;
  if (
    !isText(openLabel) ||
    !isText(closeLabel) ||
    !isText(emptyText) ||
    !isText(viewAllLabel) ||
    !isText(minCharsHint) ||
    !isText(fromLabel) ||
    !isText(one) ||
    !isText(many)
  ) {
    return null;
  }
  return {
    openLabel,
    closeLabel,
    emptyText,
    resultCount: { one, many },
    viewAllLabel,
    minCharsHint,
    fromLabel,
  };
}

/** True for an address on this site ("/producto/x/"): one slash first, and not "//host". */
function isLocalPath(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//');
}

/** True when the value has the shape of an index entry (see SearchEntry) and its address stays on this site. */
export function isSearchEntry(value: unknown): value is SearchEntry {
  if (!isRecord(value)) return false;
  const { handle, title, brand, categories, tags, price, priceIsFrom, url } =
    value;
  const { image } = value;
  const textList = (list: unknown): boolean =>
    Array.isArray(list) && list.every(isText);
  return (
    isText(handle) &&
    isText(title) &&
    (brand === null || isText(brand)) &&
    textList(categories) &&
    textList(tags) &&
    isText(price) &&
    typeof priceIsFrom === 'boolean' &&
    isText(url) &&
    isLocalPath(url) &&
    (image === null || isText(image))
  );
}

/** The entries of the index file (`{ "entries": [...] }`), leaving out any that has the wrong shape; null when the file is not an index. */
export function parseIndex(value: unknown): SearchEntry[] | null {
  if (!isRecord(value) || !Array.isArray(value.entries)) return null;
  return value.entries.filter(isSearchEntry);
}

/**
 * A function that loads the index once. The first call fetches it and the rest share that request
 * and then its answer, so the browser (and its HTTP cache) is asked a single time. A failed load
 * gives null and is not kept: the next call asks again.
 */
export function createIndexLoader(
  url: string,
  fetchFn: typeof fetch = fetch,
): () => Promise<SearchableEntry[] | null> {
  let pending: Promise<SearchableEntry[] | null> | undefined;
  const fetchIndex = async (): Promise<SearchableEntry[] | null> => {
    try {
      const response = await fetchFn(url);
      if (!response.ok) return null;
      const entries = parseIndex(await response.json());
      return entries === null ? null : prepareSearch(entries);
    } catch {
      return null;
    }
  };
  return () => {
    pending ??= fetchIndex().then((loaded) => {
      if (loaded === null) pending = undefined;
      return loaded;
    });
    return pending;
  };
}

const sharedLoaders = new Map<
  string,
  { fetchFn: typeof fetch; load: () => Promise<SearchableEntry[] | null> }
>();

/**
 * The loader that every search box on the page shares for one index address, so two boxes ask for
 * the file once. A different `fetchFn` for the same address (a test double) gets a fresh loader.
 */
export function sharedIndexLoader(
  url: string,
  fetchFn: typeof fetch = fetch,
): () => Promise<SearchableEntry[] | null> {
  const known = sharedLoaders.get(url);
  if (known?.fetchFn === fetchFn) return known.load;
  const load = createIndexLoader(url, fetchFn);
  sharedLoaders.set(url, { fetchFn, load });
  return load;
}

/**
 * What the panel body shows. `idle`: no text, so the popular terms and the categories. `hint`: too
 * few characters. `loading`: the index has not arrived. `empty`: no match, or the index could not
 * be loaded. `results`: the first entries and the total that matched.
 */
export type PanelView =
  | { readonly kind: 'idle' }
  | { readonly kind: 'hint' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'empty' }
  | {
      readonly kind: 'results';
      readonly shown: readonly SearchEntry[];
      readonly total: number;
    };

/**
 * The view for the text in the field. `index` is undefined while it loads and null when it could
 * not be loaded (then a search can only say that nothing was found).
 */
export function panelView(
  query: string,
  index: readonly SearchableEntry[] | null | undefined,
): PanelView {
  if (query.trim() === '') return { kind: 'idle' };
  if (!isSearchQuery(query)) return { kind: 'hint' };
  if (index === undefined) return { kind: 'loading' };
  if (index === null) return { kind: 'empty' };
  const found = searchEntries(index, query, index.length);
  if (found.length === 0) return { kind: 'empty' };
  return {
    kind: 'results',
    shown: found.slice(0, SEARCH_MAX_RESULTS),
    total: found.length,
  };
}

/** True when the view lists more matches than it shows, so the link to the full results is worth showing. */
export function hasMoreResults(view: PanelView): boolean {
  return view.kind === 'results' && view.total > view.shown.length;
}

/** True when the popular terms and the categories are shown: with no text, and under the empty message, so a search that found nothing has a way on. */
export function showsChips(view: PanelView): boolean {
  return view.kind === 'idle' || view.kind === 'empty';
}

/** "1 resultado" or "7 resultados". */
export function resultCountText(total: number, copy: SearchPanelCopy): string {
  return fill(total === 1 ? copy.resultCount.one : copy.resultCount.many, {
    n: total,
  });
}

/** "Ver todos los resultados (7)". */
export function viewAllText(total: number, copy: SearchPanelCopy): string {
  return fill(copy.viewAllLabel, { n: total });
}

/** What is said when nothing matched the text, which is put in the sentence as typed (but trimmed). */
export function emptyMessage(query: string, copy: SearchPanelCopy): string {
  return fill(copy.emptyText, { q: query.trim() });
}

/** The reminder of how many characters a search needs. */
export function minCharsMessage(copy: SearchPanelCopy, min: number): string {
  return fill(copy.minCharsHint, { min });
}

/** The text for the polite live region: the count, the empty message or the hint; nothing for the other views. */
export function announcement(
  view: PanelView,
  query: string,
  copy: SearchPanelCopy,
  min: number,
): string {
  if (view.kind === 'results') return resultCountText(view.total, copy);
  if (view.kind === 'empty') return emptyMessage(query, copy);
  if (view.kind === 'hint') return minCharsMessage(copy, min);
  return '';
}

/**
 * The option that is active after an arrow key. From no option (-1) Down takes the first and Up
 * the last; past either end the list wraps. -1 when there are no options.
 */
export function nextActiveIndex(
  current: number,
  count: number,
  direction: 'up' | 'down',
): number {
  if (count <= 0) return -1;
  if (direction === 'down') return current < 0 ? 0 : (current + 1) % count;
  return current <= 0 ? count - 1 : current - 1;
}

/** The page that lists every match for the text: where "Ver todos" and Enter without a selection go. */
export function searchResultsUrl(query: string): string {
  return routes.search(query.trim());
}

/** The address of the full results for the text, or null when the text is too short to search. */
export function searchPageUrl(query: string): string | null {
  return isSearchQuery(query) ? searchResultsUrl(query) : null;
}

/** Where Enter goes: the active result, else the search results page; null when there is nowhere to go. */
export function enterTarget(
  query: string,
  active: SearchEntry | undefined,
): string | null {
  return active ? active.url : searchPageUrl(query);
}

/** What Esc does: clear a field that has text, else close the panel. */
export function escapeAction(query: string): 'clear' | 'close' {
  return query === '' ? 'close' : 'clear';
}

/** True when `target` is a node outside every one of the regions. Null and non-nodes are not outside. */
export function isOutside(
  target: EventTarget | null,
  regions: readonly Node[],
): boolean {
  return (
    target instanceof Node && !regions.some((region) => region.contains(target))
  );
}

/** The id of the option at `position` in the box that starts its ids with `idPrefix`. The field's aria-activedescendant points at it. */
export function prefixedOptionId(idPrefix: string, position: number): string {
  return `${idPrefix}-option-${position}`;
}

/** The id of the option at `position` in the header's panel. */
export function optionId(position: number): string {
  return prefixedOptionId('search', position);
}

/** The ids a box puts on its parts, from its prefix: "search" gives "search-panel", "search-input" and so on. */
export function searchIds(idPrefix: string): {
  readonly panel: string;
  readonly input: string;
  readonly listbox: string;
  readonly live: string;
} {
  return {
    panel: `${idPrefix}-panel`,
    input: `${idPrefix}-input`,
    listbox: `${idPrefix}-listbox`,
    live: `${idPrefix}-live`,
  };
}

/** The delay in milliseconds before the live region says the result count. */
export const ANNOUNCE_DELAY_MS = 300;

/** How long a text must stay unchanged before it counts as a search, in milliseconds. */
export const SEARCH_REPORT_DELAY_MS = 1000;

export interface SearchReporter {
  /** The field's text changed: a searchable text that does not look personal is reported once it has stayed the same for the delay. */
  change(text: string): void;
  /** Reports the waiting text now (Enter and the link to all results leave the page), if there is one. */
  flush(): void;
  /** Forgets the waiting text. */
  cancel(): void;
}

/**
 * Tells `report` which texts the visitor searched for: one that is long enough to search and has
 * stopped changing, or is flushed. The same text twice in a row is reported once, so Enter right
 * after the delay does not count it again. A text that looks personal (see `looksPersonal`) is
 * never reported, and it is not remembered as the last text either.
 */
export function createSearchReporter(
  report: (query: string) => void,
  delayMs: number = SEARCH_REPORT_DELAY_MS,
): SearchReporter {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting: string | undefined;
  let last: string | undefined;
  const cancel = (): void => {
    clearTimeout(timer);
    waiting = undefined;
  };
  const flush = (): void => {
    clearTimeout(timer);
    const query = waiting;
    waiting = undefined;
    if (query === undefined || query === last) return;
    last = query;
    report(query);
  };
  return {
    change(text) {
      cancel();
      if (!isSearchQuery(text) || looksPersonal(text)) return;
      waiting = text.trim();
      timer = setTimeout(flush, delayMs);
    },
    flush,
    cancel,
  };
}

/** The hooks of the panel's markup: one query per part. */
const HOOKS = {
  input: '[data-search-input]',
  clear: '[data-search-clear]',
  live: '[data-search-live]',
  idle: '[data-search-idle]',
  hint: '[data-search-hint]',
  results: '[data-search-results]',
  empty: '[data-search-empty]',
  list: '[data-search-list]',
  count: '[data-search-count]',
  viewAll: '[data-search-view-all]',
  viewTop: '[data-search-view-top]',
  template: '[data-search-option]',
  popover: '[data-search-popover]',
} as const;

function part<T extends Element>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (found === null) throw new Error(`Search panel: missing ${selector}`);
  return found;
}

/** Fills one result row from the template. Every value goes in as text or as an attribute value. */
export function buildOption(
  template: HTMLTemplateElement,
  entry: SearchEntry,
  position: number,
  fromLabel: string,
  idPrefix = 'search',
): HTMLElement {
  const fragment = template.content.cloneNode(true) as DocumentFragment;
  const option = part<HTMLElement>(fragment, '[role="option"]');
  option.id = prefixedOptionId(idPrefix, position);
  part<HTMLAnchorElement>(option, 'a').setAttribute('href', entry.url);
  part(option, '[data-title]').textContent = entry.title;
  const brand = part(option, '[data-brand]');
  brand.textContent = entry.brand ?? '';
  brand.toggleAttribute('hidden', entry.brand === null);
  const from = part(option, '[data-from]');
  from.textContent = fromLabel;
  from.toggleAttribute('hidden', !entry.priceIsFrom);
  part(option, '[data-price]').textContent = entry.price;
  const image = part<HTMLImageElement>(option, 'img');
  if (entry.image === null) image.remove();
  else image.setAttribute('src', entry.image);
  return option;
}

/** Where the results live: under the header's icon (`dropdown`), or in a bar on the page (`inline`). */
type SearchBoxMode = 'dropdown' | 'inline';

export interface SearchBoxOptions {
  /** The box root, which holds the parts named by the data hooks (and, inline, the popover). */
  readonly root: HTMLElement;
  /** Starts every id of this box ("search-input", "search-option-3"), so two boxes never collide. */
  readonly idPrefix: string;
  readonly copy: SearchPanelCopy;
  /** `dropdown` by default. Inline, the field is always visible and the popover opens on focus or input. */
  readonly mode?: SearchBoxMode;
  /** The address of the index file; the site's own by default. */
  readonly indexUrl?: string;
  readonly fetchFn?: typeof fetch;
  /** Opens an address; the page's own navigation by default. */
  readonly navigate?: (url: string) => void;
  /** The fewest characters a search needs, for the hint; SEARCH_MIN_CHARS by default. */
  readonly minChars?: number;
  /** Told each text the visitor searched for; the analytics layer by default. */
  readonly report?: (query: string) => void;
}

/** What a box tells its listeners when the results open or close. */
export interface SearchBoxChange {
  readonly open: boolean;
  /** True when the one who closed it (Esc, the toggle) wants focus back where it came from. */
  readonly restoreFocus: boolean;
}

export interface SearchBox {
  readonly root: HTMLElement;
  open(): void;
  /** Closes the results. Inline, `restoreFocus` keeps focus in the field; a disclosure sends it to its icon. */
  close(restoreFocus?: boolean): void;
  isOpen(): boolean;
  /** Puts focus in the field. */
  focus(): void;
  /** Starts loading the index, without opening anything. */
  preload(): void;
  /** Calls `listener` on every open and close; returns the function that stops it. */
  subscribe(listener: (change: SearchBoxChange) => void): () => void;
  /** Removes every listener the box added. */
  destroy(): void;
}

/**
 * Closes `box` on a press outside the regions and when focus moves from a region to somewhere
 * outside them. Without focus (a related target of null) it stays open.
 */
function closeOnLeave(
  regions: readonly HTMLElement[],
  box: Pick<SearchBox, 'isOpen' | 'close'>,
  signal: AbortSignal,
): void {
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (box.isOpen() && isOutside(event.target, regions)) box.close(false);
    },
    { signal },
  );
  const closeWhenFocusLeaves = (event: FocusEvent): void => {
    if (box.isOpen() && isOutside(event.relatedTarget, regions)) {
      box.close(false);
    }
  };
  for (const region of regions) {
    region.addEventListener('focusout', closeWhenFocusLeaves, { signal });
  }
}

/**
 * The search field with its results: the ARIA combobox over a listbox, the keys, the rows, the
 * hints, the live region and the way to the full results. It does not decide where it is shown:
 * `attachDisclosure` puts a toggle button on a `dropdown` box, and an `inline` box opens and closes
 * itself around its field.
 */
export function initSearchBox(options: SearchBoxOptions): SearchBox {
  const { root, idPrefix, copy } = options;
  const inline = options.mode === 'inline';
  const minChars = options.minChars ?? SEARCH_MIN_CHARS;
  const navigate =
    options.navigate ?? ((url: string): void => location.assign(url));
  const surface = inline ? part<HTMLElement>(root, HOOKS.popover) : root;
  const input = part<HTMLInputElement>(root, HOOKS.input);
  const clear = part<HTMLElement>(root, HOOKS.clear);
  const live = part<HTMLElement>(root, HOOKS.live);
  const sections = {
    idle: part<HTMLElement>(root, HOOKS.idle),
    hint: part<HTMLElement>(root, HOOKS.hint),
    results: part<HTMLElement>(root, HOOKS.results),
    empty: part<HTMLElement>(root, HOOKS.empty),
  };
  const list = part<HTMLElement>(root, HOOKS.list);
  const count = part<HTMLElement>(root, HOOKS.count);
  const viewAll = part<HTMLAnchorElement>(root, HOOKS.viewAll);
  const viewTop = part<HTMLAnchorElement>(root, HOOKS.viewTop);
  const template = part<HTMLTemplateElement>(root, HOOKS.template);
  const load = sharedIndexLoader(
    options.indexUrl ?? routes.searchIndex(),
    options.fetchFn,
  );
  const reporter = createSearchReporter(
    options.report ?? ((query) => track('search', { query })),
  );
  const stop = new AbortController();
  const { signal } = stop;
  const listeners = new Set<(change: SearchBoxChange) => void>();

  let index: SearchableEntry[] | null | undefined;
  let view: PanelView = { kind: 'idle' };
  let shown: readonly SearchEntry[] = [];
  let active = -1;
  let announceTimer: ReturnType<typeof setTimeout> | undefined;
  let opened = false;
  let refocusing = false;

  const notify = (restoreFocus: boolean): void => {
    for (const listener of listeners) listener({ open: opened, restoreFocus });
  };

  /**
   * Writes the field's aria-expanded from the open state. It is the only writer: open and close call
   * it, so every way of closing (Esc, a press or focus outside, a chosen result, leaving the page)
   * reads as closed.
   */
  const setExpanded = (expanded: boolean): void => {
    input.setAttribute('aria-expanded', String(expanded));
  };

  const setActive = (position: number): void => {
    active = position;
    Array.from(list.children).forEach((option, at) => {
      option.setAttribute('aria-selected', String(at === position));
    });
    if (position < 0) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    input.setAttribute(
      'aria-activedescendant',
      prefixedOptionId(idPrefix, position),
    );
    list.children[position]?.scrollIntoView({ block: 'nearest' });
  };

  const render = (): void => {
    view = panelView(input.value, index);
    shown = view.kind === 'results' ? view.shown : [];
    sections.idle.hidden = !showsChips(view);
    sections.hint.hidden = view.kind !== 'hint';
    sections.results.hidden = view.kind !== 'results';
    sections.empty.hidden = view.kind !== 'empty';
    clear.hidden = input.value === '';
    if (view.kind === 'hint') {
      sections.hint.textContent = minCharsMessage(copy, minChars);
    }
    if (view.kind === 'empty') {
      sections.empty.textContent = emptyMessage(input.value, copy);
    }
    list.replaceChildren(
      ...shown.map((entry, position) =>
        buildOption(template, entry, position, copy.fromLabel, idPrefix),
      ),
    );
    if (view.kind === 'results') {
      count.textContent = resultCountText(view.total, copy);
      const moreHref = searchResultsUrl(input.value);
      viewTop.hidden = !hasMoreResults(view);
      viewTop.setAttribute('href', moreHref);
      viewAll.hidden = !hasMoreResults(view);
      viewAll.textContent = viewAllText(view.total, copy);
      viewAll.setAttribute('href', moreHref);
    }
    setActive(-1);
  };

  const announceSoon = (): void => {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      live.textContent = announcement(view, input.value, copy, minChars);
    }, ANNOUNCE_DELAY_MS);
  };

  const ensureIndex = async (): Promise<void> => {
    if (index === null) index = undefined;
    index = await load();
    if (opened) render();
  };

  const setQuery = (text: string): void => {
    input.value = text;
    render();
    announceSoon();
    reporter.change(text);
  };

  const focus = (): void => input.focus();

  const open = (): void => {
    if (opened) return;
    opened = true;
    setExpanded(true);
    surface.hidden = false;
    notify(false);
    void ensureIndex();
    render();
    focus();
  };

  const close = (restoreFocus = false): void => {
    if (!opened) return;
    opened = false;
    setExpanded(false);
    surface.hidden = true;
    clearTimeout(announceTimer);
    live.textContent = '';
    notify(restoreFocus);
    if (restoreFocus && inline) {
      refocusing = true;
      focus();
      refocusing = false;
    }
  };

  input.addEventListener(
    'input',
    () => {
      if (inline) open();
      render();
      announceSoon();
      reporter.change(input.value);
    },
    { signal },
  );

  if (inline) {
    const openOnField = (): void => {
      if (!refocusing) open();
    };
    input.addEventListener('focus', openOnField, { signal });
    input.addEventListener('click', openOnField, { signal });
    input.addEventListener(
      'focus',
      () => {
        const header = document.getElementById('site-header');
        if (header === null || refocusing) return;
        scrollBarUnderHeader(root, header, barScrollEnv(input));
      },
      { signal },
    );
    closeOnLeave([root], { isOpen: () => opened, close }, signal);
  }

  input.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (shown.length === 0) return;
        event.preventDefault();
        setActive(
          nextActiveIndex(
            active,
            shown.length,
            event.key === 'ArrowDown' ? 'down' : 'up',
          ),
        );
      } else if (event.key === 'Enter') {
        const target = enterTarget(input.value, shown[active]);
        if (target === null) return;
        event.preventDefault();
        reporter.flush();
        close(false);
        navigate(target);
      }
    },
    { signal },
  );

  // The browser opens a followed link itself, so these listeners only close the popover and never
  // prevent the default. A middle click sends `auxclick` with button 1 and no `click`; a click with
  // Ctrl or Meta sends `click`. A right click (button 2) only opens the menu, so it keeps the popover.
  const chooseResult = (event: MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest('a') !== null) {
      close(false);
    }
  };
  const chooseAll = (): void => {
    reporter.flush();
    close(false);
  };
  list.addEventListener('click', chooseResult, { signal });
  list.addEventListener(
    'auxclick',
    (event) => {
      if (event.button === 1) chooseResult(event);
    },
    { signal },
  );
  for (const link of [viewAll, viewTop]) {
    link.addEventListener('click', chooseAll, { signal });
    link.addEventListener(
      'auxclick',
      (event) => {
        if (event.button === 1) chooseAll();
      },
      { signal },
    );
  }

  clear.addEventListener(
    'click',
    () => {
      setQuery('');
      focus();
    },
    { signal },
  );

  root.addEventListener(
    'click',
    (event) => {
      const chip =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-search-term]')
          : null;
      if (chip === null) return;
      setQuery(chip.dataset.searchTerm ?? '');
      focus();
    },
    { signal },
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (!opened || event.key !== 'Escape') return;
      event.preventDefault();
      if (escapeAction(input.value) === 'clear') {
        setQuery('');
        focus();
      } else {
        close(true);
      }
    },
    { signal },
  );

  // Closed when the page is left for the back/forward cache, so the stored page never shows the
  // results, and again when a page comes back from it. Closing with restoreFocus false moves no focus.
  window.addEventListener('pagehide', () => close(false), { signal });
  window.addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) close(false);
    },
    { signal },
  );

  return {
    root,
    open,
    close,
    isOpen: () => opened,
    focus,
    preload: () => {
      void ensureIndex();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    destroy: () => {
      stop.abort();
      listeners.clear();
      clearTimeout(announceTimer);
      reporter.cancel();
    },
  };
}

/**
 * Makes a `dropdown` box the header's disclosure: the button toggles it and names the action
 * (`aria-expanded` and the open or close label), focus goes back to the button when Esc or the
 * button closes it, a press or focus outside the box and the button closes it, and the index starts
 * loading when the button is hovered or focused. Returns the function that undoes it.
 */
export function attachDisclosure(
  button: HTMLElement,
  box: SearchBox,
  copy: Pick<SearchPanelCopy, 'openLabel' | 'closeLabel'>,
): () => void {
  const stop = new AbortController();
  const { signal } = stop;
  const unsubscribe = box.subscribe(({ open, restoreFocus }) => {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? copy.closeLabel : copy.openLabel);
    if (!open && restoreFocus) button.focus();
  });
  button.addEventListener(
    'click',
    () => (box.isOpen() ? box.close(true) : box.open()),
    { signal },
  );
  button.addEventListener('pointerenter', box.preload, { signal });
  button.addEventListener('focus', box.preload, { signal });
  closeOnLeave([box.root, button], box, signal);
  return () => {
    stop.abort();
    unsubscribe();
  };
}

export interface SearchPanelOptions {
  /** The header's icon button. */
  readonly button: HTMLElement;
  /** The panel root, which holds the parts named by the data hooks. */
  readonly panel: HTMLElement;
  readonly copy: SearchPanelCopy;
  /** The prefix of the panel's ids; "search" by default, which gives "search-input" and so on. */
  readonly idPrefix?: string;
  /** The address of the index file; the site's own by default. */
  readonly indexUrl?: string;
  readonly fetchFn?: typeof fetch;
  /** Opens an address; the page's own navigation by default. */
  readonly navigate?: (url: string) => void;
  /** The fewest characters a search needs, for the hint; SEARCH_MIN_CHARS by default. */
  readonly minChars?: number;
}

export interface SearchPanel {
  open(): void;
  /** Closes the panel. `restoreFocus` sends focus back to the icon button. */
  close(restoreFocus: boolean): void;
  isOpen(): boolean;
  /** Removes every listener the panel added. */
  destroy(): void;
}

/** Wires the panel markup and the header button: a dropdown box with the button as its disclosure. */
export function initSearchPanel(options: SearchPanelOptions): SearchPanel {
  const { button, panel, copy } = options;
  const box = initSearchBox({
    root: panel,
    idPrefix: options.idPrefix ?? 'search',
    copy,
    mode: 'dropdown',
    indexUrl: options.indexUrl,
    fetchFn: options.fetchFn,
    navigate: options.navigate,
    minChars: options.minChars,
  });
  const detach = attachDisclosure(button, box, copy);
  return {
    open: box.open,
    close: box.close,
    isOpen: box.isOpen,
    destroy: () => {
      detach();
      box.destroy();
    },
  };
}

/** The attribute a started box carries, so a second start on the same box does nothing. */
const READY_ATTRIBUTE = 'data-search-ready';

/**
 * Starts every search box in `scope`. A box is an element with `data-search-panel`, the copy in
 * `data-copy`, its mode in `data-mode` and its id prefix in `data-id-prefix`; a dropdown box is
 * toggled by the button whose `aria-controls` is the box's id. A box that is already started (it
 * has `data-search-ready`) is skipped, so two scripts on a page never wire one box twice; destroying
 * the box lets it start again.
 */
export function initSearchBoxes(scope: ParentNode = document): SearchPanel[] {
  const started: SearchPanel[] = [];
  for (const root of scope.querySelectorAll<HTMLElement>(
    '[data-search-panel]',
  )) {
    if (root.hasAttribute(READY_ATTRIBUTE)) continue;
    const copy = parseCopy(root.dataset.copy);
    if (copy === null) continue;
    const idPrefix = root.dataset.idPrefix ?? 'search';
    let box: SearchPanel;
    if (root.dataset.mode === 'inline') {
      box = initSearchBox({ root, idPrefix, copy, mode: 'inline' });
    } else {
      const button = Array.from(
        scope.querySelectorAll<HTMLElement>('[aria-controls]'),
      ).find(
        (candidate) => candidate.getAttribute('aria-controls') === root.id,
      );
      if (button === undefined) continue;
      box = initSearchPanel({ button, panel: root, copy, idPrefix });
    }
    root.setAttribute(READY_ATTRIBUTE, '');
    started.push({
      ...box,
      destroy: () => {
        box.destroy();
        root.removeAttribute(READY_ATTRIBUTE);
      },
    });
  }
  return started;
}
