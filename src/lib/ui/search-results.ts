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
  LISTING_COUNT_EVENT,
  LISTING_HANDLES_EVENT,
  LISTING_READY_ATTRIBUTE,
  LISTING_READY_EVENT,
  type ListingCount,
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
  /** The part of the line above the results that says how many are on screen. */
  readonly shownLabel: string;
  /** The message when no product matches. Its LINK_PLACEHOLDER is where the link to the shop goes. */
  readonly emptyText: string;
  /** The words of that link. */
  readonly emptyLinkLabel: string;
  readonly minCharsHint: string;
  /** The line shown when the ranking could not be applied in time and every product is listed. */
  readonly loadErrorText: string;
  /** The name of the first sort option while a text is searched. */
  readonly relevanceLabel: string;
}

/** The place in the empty message where the link goes. */
export const LINK_PLACEHOLDER = '{link}';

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
  const {
    allLabel,
    shownLabel,
    emptyText,
    emptyLinkLabel,
    minCharsHint,
    loadErrorText,
    relevanceLabel,
  } = value;
  const { one, many } = value.resultCount;
  if (
    !isText(allLabel) ||
    !isText(shownLabel) ||
    !isText(emptyText) ||
    !isText(emptyLinkLabel) ||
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
    shownLabel,
    emptyText,
    emptyLinkLabel,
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
 * The line above the results, from what the listing shows: "Todos los productos" with no text, the
 * reminder for a text that is too short, and for a text the count ("1 resultado para «x»", "7 resultados
 * para «x»"). When not every product is on screen, the count of what is shown follows after a separator
 * ("51 resultados para «x» · mostrando 12"). Nothing for a text that matched nothing, since the empty
 * state speaks then.
 */
export function summaryText(
  view: ResultsView,
  count: ListingCount,
  copy: SearchResultsCopy,
): string {
  if (view.kind === 'hint') {
    return fill(copy.minCharsHint, { min: SEARCH_MIN_CHARS });
  }
  if (view.kind === 'query' && count.total === 0) return '';
  const base =
    view.kind === 'all'
      ? copy.allLabel
      : fill(count.total === 1 ? copy.resultCount.one : copy.resultCount.many, {
          n: count.total,
          q: view.query,
        });
  if (count.shown >= count.total) return base;
  return `${base} · ${fill(copy.shownLabel, { shown: count.shown })}`;
}

/**
 * The empty message in two parts, the text before the link and the text after it, with the text
 * searched in both. Empty for a view that is not a text.
 */
export function emptyParts(
  view: ResultsView,
  copy: SearchResultsCopy,
): { readonly before: string; readonly after: string } {
  if (view.kind !== 'query') return { before: '', after: '' };
  const [before = '', after = ''] = copy.emptyText.split(LINK_PLACEHOLDER);
  return {
    before: fill(before, { q: view.query }),
    after: fill(after, { q: view.query }),
  };
}

/** The empty message as one text, with the words of the link in its place. Nothing for a view that is not a text. */
export function emptyMessage(
  view: ResultsView,
  copy: SearchResultsCopy,
): string {
  if (view.kind !== 'query') return '';
  const { before, after } = emptyParts(view, copy);
  return `${before}${copy.emptyLinkLabel}${after}`;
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

/**
 * Puts the empty message in its line: the text before the link, the link (which keeps its address and
 * its words from the page), then the text after it.
 */
function fillEmptyLine(
  line: HTMLElement,
  parts: { readonly before: string; readonly after: string },
): void {
  const link = line.querySelector<HTMLElement>('[data-search-empty-link]');
  line.replaceChildren(
    parts.before,
    ...(link === null ? [] : [link]),
    parts.after,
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
  const listing = page.querySelector<HTMLElement>('[data-listing]');
  /** Writes the line above the results from what the listing shows. A text with no match is announced but not shown: the empty state speaks. */
  const showSummary = (count: ListingCount): void => {
    if (summary === null) return;
    const noMatch = view.kind === 'query' && count.total === 0;
    const text = noMatch
      ? emptyMessage(view, copy)
      : summaryText(view, count, copy);
    summary.textContent = text;
    summary.hidden = text === '';
    summary.classList.toggle('sr-only', noMatch);
  };
  /** The listing reports each render; the line above the results follows it, so the count is one line. */
  const onListingCount = (event: Event): void => {
    showSummary((event as CustomEvent<ListingCount>).detail);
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
    // Every product, or the reminder: the listing lists them all, and its count goes to the line above.
    if (listing === null) {
      showSummary({ shown: 0, total: 0 });
    } else {
      listing.addEventListener(LISTING_COUNT_EVENT, onListingCount);
      if (listing.hasAttribute(LISTING_READY_ATTRIBUTE)) {
        listing.dispatchEvent(
          new CustomEvent(LISTING_HANDLES_EVENT, { detail: null }),
        );
      }
    }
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

  const emptyLine = page.querySelector<HTMLElement>('[data-search-empty-text]');
  if (emptyLine !== null) fillEmptyLine(emptyLine, emptyParts(view, copy));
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
  listing.addEventListener(LISTING_COUNT_EVENT, onListingCount);
  listing.dispatchEvent(
    new CustomEvent(LISTING_HANDLES_EVENT, { detail: handles }),
  );
  release();
}
