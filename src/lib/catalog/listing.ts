/**
 * The rules of a category listing: which products the list shows, in which order, which ones match
 * the search, and how many are visible. Pure and browser-safe, so the build and the browser script
 * share one definition. The catalog order is the "Más pedidos" order. The search matches with the
 * same rule as the search panel (src/lib/catalog/search.ts), so the two always agree.
 */
import type { Collection, Product } from '../commerce/types';
import { fill } from '../text';
import {
  categoryTitles,
  isSearchQuery,
  matchesSearchText,
  searchText,
} from './search';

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

/** What a search needs to know about each item: its search text (see `cardSearchText`). */
export interface SearchableItem {
  /** The normalized search text of the item. */
  readonly text: string;
}

/**
 * The search text of a product card, built with the same rule as the index entry of the product
 * (`searchText` over its title, brand, categories and tags). `collections` gives the category titles.
 */
export function cardSearchText(
  product: Product,
  collections: readonly Pick<Collection, 'handle' | 'title'>[],
): string {
  return searchText({
    title: product.title,
    brand: product.brand,
    categories: categoryTitles(product, collections),
    tags: product.tags,
  });
}

/**
 * True when an item's search text passes the query of the listing. A query too short to search with
 * (see `isSearchQuery`) passes every item, so the list is unfiltered until the query is long enough.
 */
export function passesQuery(text: string, query: string): boolean {
  return !isSearchQuery(query) || matchesSearchText(text, query);
}

/** The items that pass the query, in the order given. */
export function filterByQuery<T extends SearchableItem>(
  items: readonly T[],
  query: string,
): T[] {
  return items.filter((item) => passesQuery(item.text, query));
}

/** The copy of the count above the grid: the plain form and the search forms (the collection page's `resultCount` and `queryCount`). */
export interface ResultCountWords {
  readonly resultCount: string;
  readonly queryCount: {
    readonly one: string;
    readonly many: string;
  };
}

/**
 * The count above the grid. With no search it is the plain count, "Mostrando {shown} de {total}
 * productos". With a search it counts the products found: "{n} resultado para «{q}»" for exactly one,
 * "{n} resultados para «{q}»" for any other number. `{q}` is the query, trimmed. A query too short to
 * search with counts as no search.
 */
export function resultCountText(
  words: ResultCountWords,
  state: {
    readonly shown: number;
    readonly total: number;
    readonly query: string;
  },
): string {
  if (!isSearchQuery(state.query)) {
    return fill(words.resultCount, { shown: state.shown, total: state.total });
  }
  const template =
    state.total === 1 ? words.queryCount.one : words.queryCount.many;
  return fill(template, { n: state.total, q: state.query.trim() });
}
