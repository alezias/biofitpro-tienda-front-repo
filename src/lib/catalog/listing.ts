/**
 * The rules of a category listing: which products the list shows, in which order, and how many
 * are visible. Pure and browser-safe, so the build and the browser script share one definition.
 * The catalog order is the "Más pedidos" order.
 */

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
  /** Position in the catalog, from 0. The "Más pedidos" order. */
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
