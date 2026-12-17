/**
 * The browser side of a category listing: the sort menu, "Ver más productos" and the result count.
 * The markup carries what the script needs: each card has its catalog position (data-index) and its
 * price (data-price), and the root has the page size and the count text. The sort is kept in the
 * address (?orden=), so a shared link opens in the same order.
 *
 * The HTML holds every card. The script adds the hidden class to the cards past the first page, and
 * shows the sort menu and the button, which start hidden. Without JavaScript every product is shown.
 */
import {
  isSortMode,
  LISTING_PAGE_SIZE,
  ORDER_PARAM,
  type SortMode,
  sortFromQuery,
  sortItems,
  visibleCount,
} from '../catalog/listing';
import { fill } from '../text';

/** The address and history the sort is read from and written to. The browser's own are the default. */
export interface ListingEnv {
  readonly location: Pick<Location, 'href' | 'search'>;
  readonly history: Pick<History, 'replaceState' | 'state'>;
}

const HIDDEN = 'hidden';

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
  const sortField = root.querySelector<HTMLElement>(
    '[data-listing-sort-field]',
  );
  const count = root.querySelector<HTMLElement>('[data-listing-count]');
  const more = root.querySelector<HTMLElement>('[data-listing-more]');
  const perPage = pageSizeOf(root.dataset.pageSize);
  const countTemplate = root.dataset.countTemplate ?? '';

  const cards = [
    ...grid.querySelectorAll<HTMLElement>('[data-listing-card]'),
  ].map((card) => ({
    card,
    index: Number(card.dataset.index),
    price: Number(card.dataset.price),
  }));

  let mode: SortMode = sortFromQuery(env.location.search);
  let pages = 1;

  const render = (): void => {
    const ordered = sortItems(cards, mode);
    const shown = visibleCount(pages, perPage, ordered.length);
    ordered.forEach(({ card }, position) => {
      grid.appendChild(card);
      card.classList.toggle(HIDDEN, position >= shown);
    });
    if (count)
      count.textContent = fill(countTemplate, { shown, total: ordered.length });
    more?.classList.toggle(HIDDEN, shown >= ordered.length);
  };

  if (select) select.value = mode;
  sortField?.classList.remove(HIDDEN);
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
  more?.addEventListener('click', () => {
    pages += 1;
    render();
  });

  render();
}
