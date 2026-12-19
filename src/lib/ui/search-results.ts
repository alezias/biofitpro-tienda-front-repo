/**
 * The browser side of the search results page (/buscar/). The page is static and holds every product
 * in a listing. This script reads the search text from the address (`?q=`), ranks the products with the
 * same search as the header (`searchEntries`, with no limit), and sends the handles to the listing in
 * the order of the ranking (the listing's handles event, see ./listing.ts). The listing then shows
 * them, counts them, pages them and sorts them. A new search is a normal navigation to the same page
 * with another `?q=`: the search box's Enter and "Ver todos" do that, and so does the form of the bar
 * without scripts.
 *
 * Until the ranking is ready the results are hidden (`data-search-pending` on <html>, set by the inline
 * head script) so the page never shows all the products and then jumps to the matches. The head script
 * also lifts it after a few seconds, so a request that never answers cannot leave the page blank. The
 * script also leaves the time it started on <html> (`data-search-started`, never removed), and this
 * script waits only for what is left of those seconds, so a late start never stretches the wait, and
 * it drops a ranking that arrives once the head script has already shown every product.
 *
 * What to show is decided by small pure functions; `initSearchResults` wires them to the markup.
 */
import {
  isSearchQuery,
  SEARCH_MIN_CHARS,
  type SearchableEntry,
  searchEntries,
  searchFromQuery,
} from '../catalog/search';
import { routes, SEARCH_PARAM } from '../routes';
import { fill } from '../text';
import {
  LISTING_HANDLES_EVENT,
  LISTING_READY_ATTRIBUTE,
  LISTING_READY_EVENT,
} from './listing';
import { sharedIndexLoader } from './search-panel';

/** The attribute on <html> while the ranking is not ready; the page's style hides the results under it. */
export const SEARCH_PENDING_ATTRIBUTE = 'data-search-pending';

/** The attribute on <html> that keeps the time the head script started, as `Date.now()`; it stays after the pending one is lifted. */
export const SEARCH_STARTED_ATTRIBUTE = 'data-search-started';

/** How long the results may stay hidden before the head script lifts it, in milliseconds. */
export const SEARCH_PENDING_TIMEOUT_MS = 3000;

/**
 * The script that sits inline in the head of the search page. When the address carries a search text
 * it sets the pending attribute at once and the start time on its own attribute, and arms a timer that
 * removes the pending one, so the results are never hidden for good. With no text it does nothing.
 * Any error leaves the pending attribute unset.
 */
export const SEARCH_PENDING_SCRIPT = `try{var q=new URLSearchParams(location.search).get('${SEARCH_PARAM}');if(q&&q.trim()){var d=document.documentElement;d.setAttribute('${SEARCH_PENDING_ATTRIBUTE}','');d.setAttribute('${SEARCH_STARTED_ATTRIBUTE}',''+Date.now());setTimeout(function(){d.removeAttribute('${SEARCH_PENDING_ATTRIBUTE}')},${SEARCH_PENDING_TIMEOUT_MS})}}catch(e){}`;

/**
 * What is left of the pending time, in milliseconds, from the start time the head script wrote and the time now. Never more than `timeoutMs`, and 0 once the time is up. A value that is
 * not a plain whole number of milliseconds (missing, empty, garbage) gives the whole `timeoutMs`; so
 * does a start in the future, as when the clock was set back.
 */
export function pendingRemainingMs(
  startedAt: string | null,
  now: number,
  timeoutMs: number,
): number {
  if (startedAt === null || !/^\d{1,16}$/.test(startedAt)) return timeoutMs;
  return Math.min(
    timeoutMs,
    Math.max(0, timeoutMs - (now - Number(startedAt))),
  );
}

/** The copy the script needs, written by the page into a data attribute. */
export interface SearchResultsCopy {
  /** The line above the products when there is no search text. */
  readonly allLabel: string;
  readonly resultCount: { readonly one: string; readonly many: string };
  readonly emptyText: string;
  readonly minCharsHint: string;
  /** The line shown when the ranking could not be applied in time and every product is listed. */
  readonly loadErrorText: string;
  /** The name of the first sort option while a text is searched. */
  readonly relevanceLabel: string;
}

function isText(value: unknown): value is string {
  return typeof value === 'string';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The copy from the text of its data attribute, or null when it is not JSON of the right shape. */
export function parseResultsCopy(
  raw: string | undefined,
): SearchResultsCopy | null {
  let value: unknown;
  try {
    value = JSON.parse(raw ?? '');
  } catch {
    return null;
  }
  if (!isRecord(value) || !isRecord(value.resultCount)) return null;
  const { allLabel, emptyText, minCharsHint, loadErrorText, relevanceLabel } =
    value;
  const { one, many } = value.resultCount;
  if (
    !isText(allLabel) ||
    !isText(emptyText) ||
    !isText(minCharsHint) ||
    !isText(loadErrorText) ||
    !isText(relevanceLabel) ||
    !isText(one) ||
    !isText(many)
  ) {
    return null;
  }
  return {
    allLabel,
    resultCount: { one, many },
    emptyText,
    minCharsHint,
    loadErrorText,
    relevanceLabel,
  };
}

/**
 * What the page is asked to show. `all`: no text (or only spaces), so every product. `hint`: some
 * text, but too short to search, so every product and a reminder. `query`: a text to search, as typed
 * but trimmed.
 */
export type ResultsView =
  | { readonly kind: 'all' }
  | { readonly kind: 'hint' }
  | { readonly kind: 'query'; readonly query: string };

/** The view for the query string of the address (`?q=vitamina`). */
export function resultsView(search: string): ResultsView {
  const query = searchFromQuery(search).trim();
  if (query === '') return { kind: 'all' };
  return isSearchQuery(query) ? { kind: 'query', query } : { kind: 'hint' };
}

/** The product handles of every match of the query, best match first. No limit: the whole ranking. */
export function rankedHandles(
  index: readonly SearchableEntry[],
  query: string,
): string[] {
  return searchEntries(index, query, index.length).map((entry) => entry.handle);
}

/**
 * The line above the results: "Todos los productos" with no text, the reminder for a text that is too
 * short, and for a text the count ("1 resultado para «x»", "7 resultados para «x»"). Nothing for a text
 * that matched nothing, since the empty state speaks then. `total` is the number of matches.
 */
export function summaryText(
  view: ResultsView,
  total: number,
  copy: SearchResultsCopy,
): string {
  if (view.kind === 'all') return copy.allLabel;
  if (view.kind === 'hint') {
    return fill(copy.minCharsHint, { min: SEARCH_MIN_CHARS });
  }
  if (total === 0) return '';
  return fill(total === 1 ? copy.resultCount.one : copy.resultCount.many, {
    n: total,
    q: view.query,
  });
}

/** The message of the empty state, with the text searched in it. Nothing for a view that is not a text. */
export function emptyMessage(
  view: ResultsView,
  copy: SearchResultsCopy,
): string {
  return view.kind === 'query' ? fill(copy.emptyText, { q: view.query }) : '';
}

/** One entry of the sort menu: its value and the text it shows. */
export interface SortOptionText {
  readonly value: string;
  readonly label: string;
}

/**
 * The sort menu's options for the view. While a text is searched, the first option (`popular`, the
 * default order of the list) is the order of the ranking, so it reads as the relevance; the others
 * stay. With no text the menu is as the Tienda page has it.
 */
export function sortOptionTexts(
  options: readonly SortOptionText[],
  view: ResultsView,
  relevanceLabel: string,
): SortOptionText[] {
  return options.map((option) =>
    view.kind === 'query' && option.value === 'popular'
      ? { value: option.value, label: relevanceLabel }
      : { value: option.value, label: option.label },
  );
}

/** Resolves once the listing is wired: at once if it already is, else on its ready event. */
function whenListingReady(listing: HTMLElement): Promise<void> {
  if (listing.hasAttribute(LISTING_READY_ATTRIBUTE)) return Promise.resolve();
  return new Promise((resolve) => {
    listing.addEventListener(LISTING_READY_EVENT, () => resolve(), {
      once: true,
    });
  });
}

export interface SearchResultsOptions {
  /** The element that holds the search box, the summary line and the listing. Its `data-copy` is the copy. */
  readonly page: HTMLElement;
  /** The query string of the address; the page's own by default. */
  readonly search?: string;
  /** Loads the prepared index; the one the search boxes share by default. */
  readonly load?: () => Promise<SearchableEntry[] | null>;
  /** The document whose <html> carries the pending attribute; the page's own by default. */
  readonly doc?: Document;
  /**
   * The whole time the results may stay hidden, counted from the start the head script wrote on <html>
   * (or from now when it wrote none): after that every product is listed. SEARCH_PENDING_TIMEOUT_MS by default.
   */
  readonly timeoutMs?: number;
  /** The time now in milliseconds, as `Date.now()`; that one by default. */
  readonly now?: () => number;
}

/**
 * Applies the search of the address to the page: fills the search field, writes the summary line,
 * and sends the ranking to the listing. Always lifts the pending state when it ends: with the
 * ranking; with every product when there is no usable text; or with every product and the load error
 * line when the index cannot be loaded, or does not arrive within `timeoutMs` of the head script's
 * start. When that time is already up on arrival, it does not even wait. A ranking that arrives after
 * that is dropped, so the list the reader is looking at never jumps.
 */
export async function initSearchResults(
  options: SearchResultsOptions,
): Promise<void> {
  const { page } = options;
  const doc = options.doc ?? document;
  const release = (): void => {
    doc.documentElement.removeAttribute(SEARCH_PENDING_ATTRIBUTE);
  };
  const copy = parseResultsCopy(page.dataset.copy);
  if (copy === null) {
    release();
    return;
  }
  const search = options.search ?? location.search;
  const view = resultsView(search);
  const summary = page.querySelector<HTMLElement>('[data-search-summary]');
  const input = page.querySelector<HTMLInputElement>('[data-search-input]');
  /** Writes the line above the results. A text with no match is announced but not shown: the empty state speaks. */
  const showSummary = (total: number): void => {
    if (summary === null) return;
    const noMatch = view.kind === 'query' && total === 0;
    const text = noMatch
      ? emptyMessage(view, copy)
      : summaryText(view, total, copy);
    summary.textContent = text;
    summary.hidden = text === '';
    summary.classList.toggle('sr-only', noMatch);
  };
  const showLoadError = (): void => {
    if (summary === null) return;
    summary.textContent = copy.loadErrorText;
    summary.hidden = false;
    summary.classList.remove('sr-only');
  };

  if (input !== null && view.kind !== 'all')
    input.value = searchFromQuery(search);
  if (view.kind !== 'query') {
    showSummary(0);
    release();
    return;
  }

  const startedAt = doc.documentElement.getAttribute(SEARCH_STARTED_ATTRIBUTE);
  const remaining = pendingRemainingMs(
    startedAt,
    (options.now ?? Date.now)(),
    options.timeoutMs ?? SEARCH_PENDING_TIMEOUT_MS,
  );
  const load = options.load ?? sharedIndexLoader(routes.searchIndex());
  const listing = page.querySelector<HTMLElement>('[data-listing]');
  if (remaining === 0) {
    showLoadError();
    release();
    return;
  }
  const ready = (async () => {
    const loaded = await load();
    if (loaded === null || listing === null) return null;
    await whenListingReady(listing);
    return loaded;
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), remaining);
  });
  const raced = await Promise.race([ready, timeout]);
  clearTimeout(timer);
  /** The head script lifting the mark on its own deadline has already shown every product: a ranking now would make the list jump. */
  const headReleased =
    startedAt !== null &&
    !doc.documentElement.hasAttribute(SEARCH_PENDING_ATTRIBUTE);
  const index = headReleased ? null : raced;
  if (index === null || listing === null) {
    showLoadError();
    release();
    return;
  }

  const emptyLine = listing.querySelector<HTMLElement>(
    '[data-listing-empty] p',
  );
  if (emptyLine !== null) emptyLine.textContent = emptyMessage(view, copy);
  const select = listing.querySelector<HTMLSelectElement>(
    '[data-listing-sort]',
  );
  if (select !== null) {
    const texts = new Map(
      sortOptionTexts(
        Array.from(select.options, (option) => ({
          value: option.value,
          label: option.textContent,
        })),
        view,
        copy.relevanceLabel,
      ).map((option) => [option.value, option.label]),
    );
    for (const option of select.options) {
      option.textContent = texts.get(option.value) ?? option.textContent;
    }
  }
  const handles = rankedHandles(index, view.query);
  listing.dispatchEvent(
    new CustomEvent(LISTING_HANDLES_EVENT, { detail: handles }),
  );
  showSummary(handles.length);
  release();
}
