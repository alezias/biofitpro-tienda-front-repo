/**
 * The browser side of a category listing: the sort menu, the search field, "Ver más productos", the
 * empty state and the result count. The markup carries what the script needs: each card has its
 * catalog position (data-index), its price (data-price) and its search text (data-search), and the
 * root has the page size and the count and empty-state texts. The sort and the search are kept in the
 * address (?orden=, ?q=), so a shared link opens in the same order and with the same search.
 *
 * The HTML holds every card. The script filters the cards in place, with no request, and adds the
 * hidden class to the cards that are not shown. The sort menu is rendered visible and the search field
 * invisible, so each holds its space; the script only makes the search field visible and shows the search
 * clear button and the empty state when they are needed. Without JavaScript every product is shown, and
 * the markup hides the sort menu and the search field.
 */
import {
  filterByQuery,
  isSortMode,
  LISTING_PAGE_SIZE,
  ORDER_PARAM,
  type ResultCountWords,
  resultCountText,
  type SortMode,
  sortFromQuery,
  sortItems,
  visibleCount,
} from '../catalog/listing';
import { searchFromQuery, withSearchQuery } from '../catalog/search';
import { fill } from '../text';

/** The address and history the sort and the search are read from and written to. The browser's own are the default. */
export interface ListingEnv {
  readonly location: Pick<Location, 'href' | 'search'>;
  readonly history: Pick<History, 'replaceState' | 'state'>;
}

/** The wait after the last key press before the list follows the search field, in milliseconds. */
export const SEARCH_DEBOUNCE_MS = 250;

const HIDDEN = 'hidden';
/** The class that holds the search field's space while it is not shown. */
const INVISIBLE = 'invisible';

function pageSizeOf(raw: string | undefined): number {
  const size = Number(raw);
  return Number.isInteger(size) && size > 0 ? size : LISTING_PAGE_SIZE;
}

/** Wires one listing (the element with data-listing) to its controls. Runs once per listing. */
export function initListing(
  root: HTMLElement,
  env: ListingEnv = { location: window.location, history: window.history },
): void {
  const grid = root.querySelector<HTMLElement>('[data-listing-grid]');
  if (!grid) return;
  const select = root.querySelector<HTMLSelectElement>('[data-listing-sort]');
  const searchField = root.querySelector<HTMLElement>(
    '[data-listing-search-field]',
  );
  const form = root.querySelector<HTMLFormElement>(
    '[data-listing-search-form]',
  );
  const input = root.querySelector<HTMLInputElement>('[data-listing-search]');
  const clearField = root.querySelector<HTMLElement>(
    '[data-listing-search-clear]',
  );
  const clearButtons = root.querySelectorAll<HTMLElement>(
    '[data-listing-search-clear], [data-listing-empty-clear]',
  );
  const empty = root.querySelector<HTMLElement>('[data-listing-empty]');
  const emptyText = root.querySelector<HTMLElement>(
    '[data-listing-empty-text]',
  );
  const count = root.querySelector<HTMLElement>('[data-listing-count]');
  const more = root.querySelector<HTMLElement>('[data-listing-more]');
  const perPage = pageSizeOf(root.dataset.pageSize);
  const words: ResultCountWords = {
    resultCount: root.dataset.countTemplate ?? '',
    queryCount: {
      one: root.dataset.queryCountOne ?? '',
      many: root.dataset.queryCountMany ?? '',
    },
  };
  const emptyTemplate = root.dataset.emptySearch ?? '';

  const cards = [
    ...grid.querySelectorAll<HTMLElement>('[data-listing-card]'),
  ].map((card) => ({
    card,
    index: Number(card.dataset.index),
    price: Number(card.dataset.price),
    text: card.dataset.search ?? '',
  }));

  let mode: SortMode = sortFromQuery(env.location.search);
  let query: string = searchFromQuery(env.location.search);
  let pages = 1;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const typed = (): string => input?.value ?? '';

  const syncClear = (): void => {
    clearField?.classList.toggle(HIDDEN, typed() === '');
  };

  const render = (): void => {
    const ordered = sortItems(cards, mode);
    const matching = filterByQuery(ordered, query);
    const shown = visibleCount(pages, perPage, matching.length);
    const visible = new Set(matching.slice(0, shown));
    ordered.forEach((item) => {
      grid.appendChild(item.card);
      item.card.classList.toggle(HIDDEN, !visible.has(item));
    });
    if (count)
      count.textContent = resultCountText(words, {
        shown,
        total: matching.length,
        query,
      });
    empty?.classList.toggle(HIDDEN, matching.length > 0);
    if (emptyText)
      emptyText.textContent = fill(emptyTemplate, { q: query.trim() });
    more?.classList.toggle(HIDDEN, shown >= matching.length);
    syncClear();
  };

  /** Searches for the text: the list starts again from its first page, and the address keeps the text in ?q=. */
  const applyQuery = (text: string): void => {
    clearTimeout(timer);
    query = text;
    pages = 1;
    env.history.replaceState(
      env.history.state,
      '',
      withSearchQuery(env.location.href, text),
    );
    render();
  };

  if (select) select.value = mode;
  if (input) input.value = query;
  searchField?.classList.remove(INVISIBLE);
  if (select) {
    select.addEventListener('change', () => {
      const value = select.value;
      if (!isSortMode(value)) return;
      mode = value;
      const url = new URL(env.location.href);
      if (value === 'popular') url.searchParams.delete(ORDER_PARAM);
      else url.searchParams.set(ORDER_PARAM, value);
      env.history.replaceState(env.history.state, '', url);
      render();
    });
  }
  input?.addEventListener('input', () => {
    syncClear();
    clearTimeout(timer);
    timer = setTimeout(() => applyQuery(typed()), SEARCH_DEBOUNCE_MS);
  });
  // Enter in the field submits the form. The list follows it at once, without a request.
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    applyQuery(typed());
  });
  clearButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (input) input.value = '';
      applyQuery('');
      input?.focus();
    });
  });
  more?.addEventListener('click', () => {
    pages += 1;
    render();
  });

  render();
}
