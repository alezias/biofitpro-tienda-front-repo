/**
 * The rules of a category listing: which products the list shows, in which order, and how many are
 * visible. Pure and browser-safe, so the build and the browser script share one definition. The catalog
 * order is the "Más pedidos" order. A page can narrow the list to some products and give their order
 * (see `itemsByHandles`).
 */
import { fill } from '../text';

/** Cards on one page of a listing. "Ver más productos" adds the next page. */
export const LISTING_PAGE_SIZE = 12;

/** The sort menu's values. Each one is the `value` of an option in src/content/pages/collection.yaml. */
export const SORT_MODES = ['popular', 'price-asc', 'price-desc'] as const;
export type SortMode = (typeof SORT_MODES)[number];

const SORT_SET: ReadonlySet<string> = new Set(SORT_MODES);

/** The query parameter that keeps the sort in the address, so a shared link opens in the same order. */
export const ORDER_PARAM = 'orden';

/** True for a sort value the listing knows. Anything else, from a URL or a form, is refused. */
export function isSortMode(value: unknown): value is SortMode {
  return typeof value === 'string' && SORT_SET.has(value);
}

/** The sort named in a query string (`?orden=price-asc`), or "popular" when it names none or an unknown one. */
export function sortFromQuery(search: string): SortMode {
  const value = new URLSearchParams(search).get(ORDER_PARAM);
  return isSortMode(value) ? value : 'popular';
}

/** What a sort needs to know about each item. */
export interface SortableItem {
  /** Position in the default order, from 0: the catalog order, or the order of the handles (see `listedItems`). */
  readonly index: number;
  /** The lowest variant price, in dollars. */
  readonly price: number;
}

/** Whole cents, so prices that differ only by float noise compare as equal. */
const cents = (amount: number): number => Math.round(amount * 100);

/**
 * The items in the order of `mode`, as a new array. Equal prices keep the catalog order, so the
 * sort is stable whatever order the items arrive in.
 */
export function sortItems<T extends SortableItem>(
  items: readonly T[],
  mode: SortMode,
): T[] {
  const byCatalog = (a: T, b: T) => a.index - b.index;
  const compare =
    mode === 'price-asc'
      ? (a: T, b: T) => cents(a.price) - cents(b.price) || byCatalog(a, b)
      : mode === 'price-desc'
        ? (a: T, b: T) => cents(b.price) - cents(a.price) || byCatalog(a, b)
        : byCatalog;
  return [...items].sort(compare);
}

/**
 * How many of `total` items are visible after `pages` pages of `perPage`. The first page shows
 * `perPage` items; each "Ver más productos" adds one page. Never more than `total`; zero for a
 * page count that is not a positive whole number.
 */
export function visibleCount(
  pages: number,
  perPage: number,
  total: number,
): number {
  if (!Number.isInteger(pages) || pages < 1) return 0;
  return Math.min(total, pages * perPage);
}

/** The products of the combos list: the ones marked as combos, in catalog order. */
export function comboProducts<T extends { readonly isCombo?: boolean }>(
  products: readonly T[],
): T[] {
  return products.filter((product) => product.isCombo === true);
}

/**
 * True when the catalog has a combo. Without one the store has no combos page, no menu link and no
 * combos chip, so none of them is built or drawn.
 */
export function hasCombos<T extends { readonly isCombo?: boolean }>(
  products: readonly T[],
): boolean {
  return comboProducts(products).length > 0;
}

/** What a listing needs to know about each item to pick it by its product handle. */
export interface HandleItem {
  /** The handle of the product. */
  readonly handle: string;
}

/**
 * The items whose handle is in `handles`, in the order of `handles`. A handle that no item has is
 * skipped, and a handle given twice counts once, at its first place. If two items share a handle,
 * the first of them stays.
 */
export function itemsByHandles<T extends HandleItem>(
  items: readonly T[],
  handles: readonly string[],
): T[] {
  const byHandle = new Map<string, T>();
  for (const item of items) {
    if (!byHandle.has(item.handle)) byHandle.set(item.handle, item);
  }
  const picked = new Set<string>();
  const found: T[] = [];
  for (const handle of handles) {
    const item = byHandle.get(handle);
    if (item === undefined || picked.has(handle)) continue;
    picked.add(handle);
    found.push(item);
  }
  return found;
}

/**
 * A link to a product as a content file keeps it: the reference object, or the handle as text (Shopify).
 * The lists that go first (`firstProducts`, `firstCombos`) are made of these.
 */
export type HandleLink = string | { readonly id: string };

/**
 * The items with the picked ones first: the picked items in the list's order, then the rest in the order
 * they came. A name that no item has, or one given twice, is skipped, and so is a name whose item is not in
 * `items` (a product of another category, or one that is not a combo). A list that is null or undefined gives
 * the items as they are.
 */
export function firstInOrder<T extends HandleItem>(
  items: readonly T[],
  picked: readonly HandleLink[] | null | undefined,
): T[] {
  if (!picked) return [...items];
  const first = itemsByHandles(
    items,
    picked.map((link) => (typeof link === 'string' ? link : link.id)),
  );
  const taken = new Set<T>(first);
  return [...first, ...items.filter((item) => !taken.has(item))];
}

/**
 * The items a listing starts from, in their default order. With no handles (null or undefined) they
 * are all the items, in the order given. With handles they are the items those handles name, in the
 * order of the handles. Each returned item carries its place in that order as `index`, so `sortItems`
 * keeps that order under "Más pedidos" and sorts the rest by price.
 */
export function listedItems<T extends SortableItem & HandleItem>(
  items: readonly T[],
  handles: readonly string[] | null | undefined,
): T[] {
  if (!handles) return [...items];
  return itemsByHandles(items, handles).map((item, index) => ({
    ...item,
    index,
  }));
}

/**
 * The handles a page sends with the listing's event: the strings of an array, in order. Anything else
 * (no detail, or a value that is not a list) is no list at all, so null, and the listing shows every product.
 */
export function handlesFromDetail(detail: unknown): string[] | null {
  if (!Array.isArray(detail)) return null;
  return detail.filter(
    (handle): handle is string => typeof handle === 'string',
  );
}

/** The count above the grid in the copy of the page: the text for exactly one product, and for any other number. */
export interface ResultCountCopy {
  readonly one: string;
  readonly many: string;
}

/**
 * The count above the grid, such as "{shown} de {total} productos" in the copy of the page:
 * `copy.one` when the list has exactly one product, else `copy.many`, with `{shown}` and `{total}`
 * filled in.
 */
export function resultCountText(
  copy: ResultCountCopy,
  state: { readonly shown: number; readonly total: number },
): string {
  return fill(state.total === 1 ? copy.one : copy.many, {
    shown: state.shown,
    total: state.total,
  });
}

/** The handle of the collection the home page is built on. It is not a category to offer on a page. */
const FRONTPAGE_HANDLE = 'frontpage';

/**
 * The first `count` categories, in catalog order, leaving out the frontpage collection. The 404 page
 * offers these, so a visitor who mistyped an address can pick a category.
 */
export function firstCategories<T extends HandleItem>(
  collections: readonly T[],
  count: number,
): T[] {
  return collections
    .filter((collection) => collection.handle !== FRONTPAGE_HANDLE)
    .slice(0, count);
}
