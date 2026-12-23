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
 * A listing marked data-listing-keep-place keeps the number of pages shown in the history entry, so Back
 * shows as many products as before and the browser puts the page at the same place. A normal visit is a new
 * entry and starts with the first page. On such a return nothing grows in (LISTING_RESTORE_SCRIPT).
 *
 * The sort menu is rendered visible, so it holds its space. Without JavaScript every product is shown, and
 * the markup hides the sort menu.
 *
 * Two of the visitor's actions move: "Ver más productos" grows the cards it shows in together, and a sort
 * grows in every card on screen the same way. A press of "Ver más productos" from the keyboard also moves the
 * focus to the first new product. The first load and a list of handles do not move, and nothing moves under reduced motion.
 * The moves go through ListingMotion, so a test can record them.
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

/** The attribute of a listing that keeps its place in the history entry. */
const KEEP_PLACE_ATTRIBUTE = 'data-listing-keep-place';

/** The key of the history state that holds how many pages the listing showed. */
const LISTING_PAGES_STATE = 'listingPages';

/** The attribute of a listing the visitor came back to: the page reveal does not play on it. */
export const LISTING_RESTORED_ATTRIBUTE = 'data-listing-restored';

/**
 * Runs inline as the first child of a listing that keeps its place, before its blocks are painted: it marks a
 * listing whose history entry was seen before, so nothing on it grows in again.
 */
export const LISTING_RESTORE_SCRIPT = `if(history.state&&history.state.${LISTING_PAGES_STATE})document.currentScript.parentElement.setAttribute('${LISTING_RESTORED_ATTRIBUTE}','')`;

/** What a listing shows: the products on screen, and the products it lists in all. */
export interface ListingCount {
  readonly shown: number;
  readonly total: number;
}

/** What a listing moves with: the visitor's reduced-motion setting, and a way to play one move on an element. */
export interface ListingMotion {
  readonly reduced: () => boolean;
  readonly play: (
    target: Element,
    frames: Keyframe[],
    timing: KeyframeAnimationOptions,
  ) => void;
}

/** How cards arrive after "Ver más productos" or a sort: together, from the reveal's size and opacity (theme.css). */
const GROW_IN_FRAMES: Keyframe[] = [
  { scale: 'var(--grow-scale)', opacity: 'var(--grow-opacity)' },
  { scale: 1, opacity: 1 },
];
const GROW_IN_TIMING: KeyframeAnimationOptions = {
  duration: 400,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
};

/** The browser's own motion: the reduced-motion setting, and the Web Animations API. */
const browserMotion: ListingMotion = {
  reduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  play: (target, frames, timing) => {
    target.animate(frames, timing);
  },
};

const HIDDEN = 'hidden';

function pageSizeOf(raw: string | undefined): number {
  const size = Number(raw);
  return Number.isInteger(size) && size > 0 ? size : LISTING_PAGE_SIZE;
}

/** The history state as an object, whatever another script left there. */
function stateObject(state: unknown): Record<string, unknown> {
  return typeof state === 'object' && state !== null
    ? (state as Record<string, unknown>)
    : {};
}

/** The pages the history entry says were shown, or the first page. */
function pagesFromState(state: unknown): number {
  const pages = stateObject(state)[LISTING_PAGES_STATE];
  return typeof pages === 'number' && Number.isInteger(pages) && pages > 0
    ? pages
    : 1;
}

/** Wires one listing (the element with data-listing) to its controls. Runs once per listing. */
export function initListing(
  root: HTMLElement,
  env: ListingEnv = { location: window.location, history: window.history },
  motion: ListingMotion = browserMotion,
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
  const keepsPlace = root.hasAttribute(KEEP_PLACE_ATTRIBUTE);
  let pages = keepsPlace ? pagesFromState(env.history.state) : 1;
  let onScreen = new Set<HTMLElement>();

  /**
   * Lays the cards out and shows the first page. Returns the cards that were not on screen before, in their
   * order.
   */
  const render = (): HTMLElement[] => {
    const ordered = sortItems(listedItems(cards, handles), mode);
    const shown = visibleCount(pages, perPage, ordered.length);
    const shownNow = new Set(ordered.slice(0, shown).map((item) => item.card));
    const arrived = [...shownNow].filter((card) => !onScreen.has(card));
    onScreen = shownNow;
    const listed = new Set(ordered.map((item) => item.card));
    // The listed cards come first, in their order; the cards that are not listed follow, hidden.
    [...ordered, ...cards.filter((item) => !listed.has(item.card))].forEach(
      (item) => {
        grid.appendChild(item.card);
        item.card.classList.toggle(HIDDEN, !shownNow.has(item.card));
      },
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
    return arrived;
  };

  /** The given cards grow in together; the others stay still. */
  const growIn = (arrived: Iterable<HTMLElement>): void => {
    if (motion.reduced()) return;
    for (const card of arrived)
      motion.play(card, GROW_IN_FRAMES, GROW_IN_TIMING);
  };

  /** Writes the number of pages into the history entry, where Back finds it. */
  const keepPlace = (): void => {
    if (!keepsPlace) return;
    env.history.replaceState(
      { ...stateObject(env.history.state), [LISTING_PAGES_STATE]: pages },
      '',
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
      render();
      // Every card on screen has a new place, so all of them arrive again.
      growIn(onScreen);
    });
  }
  root.addEventListener(LISTING_HANDLES_EVENT, (event: Event) => {
    handles = handlesFromDetail((event as CustomEvent<unknown>).detail);
    pages = 1;
    render();
  });
  more?.addEventListener('click', (event) => {
    pages += 1;
    keepPlace();
    const arrived = render();
    growIn(arrived);
    // A click with no pointer count comes from the keyboard or a screen reader.
    if (event.detail === 0)
      arrived[0]?.querySelector<HTMLElement>('a[href]')?.focus();
  });

  render();
  keepPlace();
  root.setAttribute(LISTING_READY_ATTRIBUTE, '');
  root.dispatchEvent(new CustomEvent(LISTING_READY_EVENT));
}
