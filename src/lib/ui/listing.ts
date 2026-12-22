/**
 * The browser side of a category listing: the sort menu, "Ver más productos", the empty state and the
 * result count. The markup carries what the script needs: each card has its catalog position (data-index)
 * and its price (data-price), and inside it its product handle (data-handle). The root has the page size
 * and the count text for one product and for any other number. The sort is kept in the address (?orden=), so a shared link opens in the same order.
 *
 * The HTML holds every card. The script shows the first page and adds the hidden class to the cards that
 * are not shown, with no request. A page can narrow the list to some products: it dispatches
 * LISTING_HANDLES_EVENT on the root, with the handles to show as `detail`, in the order to show them. Then
 * only those products are listed, in that order, and the count, the pager and the sort work on them. An
 * empty list shows the empty state and hides the count and the sort menu; no list (null) shows every
 * product again. Each render dispatches LISTING_COUNT_EVENT on the root, with what is shown. Once the
 * listing is wired the root has `data-listing-ready` and says so with LISTING_READY_EVENT.
 *
 * The sort menu is rendered visible, so it holds its space. Without JavaScript every product is shown, and
 * the markup hides the sort menu.
 */
import {
  handlesFromDetail,
  isSortMode,
  LISTING_PAGE_SIZE,
  listedItems,
  ORDER_PARAM,
  resultCountText,
  type SortMode,
  sortFromQuery,
  sortItems,
  visibleCount,
} from '../catalog/listing';
import { SHOW_AT_ONCE_EVENT } from '../motion/presets';

/** The address and history the sort is read from and written to. The browser's own are the default. */
export interface ListingEnv {
  readonly location: Pick<Location, 'href' | 'search'>;
  readonly history: Pick<History, 'replaceState' | 'state'>;
}

/**
 * The event that sets the products a listing shows. Dispatch it on the root with the product handles as
 * `detail`: an array, in the order to show. `null` or no list shows every product.
 */
export const LISTING_HANDLES_EVENT = 'listing:set-handles';

/**
 * The attribute the root carries once `initListing` has wired it, and the event it dispatches on the
 * root at that moment. A page that sends handles must wait for them: a handles event that arrives
 * before the listing is wired is lost. Check the attribute first, then listen for the event.
 */
export const LISTING_READY_ATTRIBUTE = 'data-listing-ready';
export const LISTING_READY_EVENT = 'listing:ready';

/**
 * The event the root gets each time the listing renders. Its `detail` is a ListingCount: how many
 * products are on screen, and how many the listing lists in all.
 */
export const LISTING_COUNT_EVENT = 'listing:count';

/** What a listing shows: the products on screen, and the products it lists in all. */
export interface ListingCount {
  readonly shown: number;
  readonly total: number;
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
  const empty = root.querySelector<HTMLElement>('[data-listing-empty]');
  const count = root.querySelector<HTMLElement>('[data-listing-count]');
  const more = root.querySelector<HTMLElement>('[data-listing-more]');
  const perPage = pageSizeOf(root.dataset.pageSize);
  const countCopy = {
    one: root.dataset.countOne ?? '',
    many: root.dataset.countMany ?? '',
  };

  const cards = [
    ...grid.querySelectorAll<HTMLElement>('[data-listing-card]'),
  ].map((card) => ({
    card,
    index: Number(card.dataset.index),
    price: Number(card.dataset.price),
    handle:
      card.querySelector<HTMLElement>('[data-handle]')?.dataset.handle ?? '',
  }));

  let mode: SortMode = sortFromQuery(env.location.search);
  let handles: string[] | null = null;
  let pages = 1;

  /**
   * Lays the cards out and shows the first page. `reveal` says whether the cards it brings into view arrive
   * with their move: the first page, "Ver más" and a new search do; a new sort only re-orders the cards the
   * page already has, so the motion module shows the cards on screen at once.
   */
  const render = (reveal = true): void => {
    const ordered = sortItems(listedItems(cards, handles), mode);
    const shown = visibleCount(pages, perPage, ordered.length);
    const onScreen = new Set(ordered.slice(0, shown).map((item) => item.card));
    const listed = new Set(ordered.map((item) => item.card));
    // The listed cards come first, in their order; the cards that are not listed follow, hidden.
    [...ordered, ...cards.filter((item) => !listed.has(item.card))].forEach(
      (item) => {
        grid.appendChild(item.card);
        item.card.classList.toggle(HIDDEN, !onScreen.has(item.card));
      },
    );
    if (!reveal)
      grid.dispatchEvent(
        new CustomEvent<Element[]>(SHOW_AT_ONCE_EVENT, {
          bubbles: true,
          detail: [...onScreen],
        }),
      );
    if (count) {
      count.textContent = resultCountText(countCopy, {
        shown,
        total: ordered.length,
      });
      count.classList.toggle(HIDDEN, ordered.length === 0);
    }
    sortField?.classList.toggle(HIDDEN, ordered.length === 0);
    empty?.classList.toggle(HIDDEN, ordered.length > 0);
    more?.classList.toggle(HIDDEN, shown >= ordered.length);
    const counted: ListingCount = { shown, total: ordered.length };
    root.dispatchEvent(
      new CustomEvent<ListingCount>(LISTING_COUNT_EVENT, { detail: counted }),
    );
  };

  if (select) {
    select.value = mode;
    select.addEventListener('change', () => {
      const value = select.value;
      if (!isSortMode(value)) return;
      mode = value;
      const url = new URL(env.location.href);
      if (value === 'popular') url.searchParams.delete(ORDER_PARAM);
      else url.searchParams.set(ORDER_PARAM, value);
      env.history.replaceState(env.history.state, '', url);
      render(false);
    });
  }
  root.addEventListener(LISTING_HANDLES_EVENT, (event: Event) => {
    handles = handlesFromDetail((event as CustomEvent<unknown>).detail);
    pages = 1;
    render();
  });
  more?.addEventListener('click', () => {
    pages += 1;
    render();
  });

  render();
  root.setAttribute(LISTING_READY_ATTRIBUTE, '');
  root.dispatchEvent(new CustomEvent(LISTING_READY_EVENT));
}
