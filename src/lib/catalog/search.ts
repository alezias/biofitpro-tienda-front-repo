/**
 * The rules of the product search: how a text is compared, which products match a query and in
 * which order, and the entries the search panel loads from the index file. Pure and browser-safe,
 * so the build (the index endpoint, the cards of the shop) and the browser (the panel) share one
 * definition.
 *
 * Two surfaces search with these rules and must agree:
 * - The panel searches the index entries: `prepareSearch` once, then `searchEntries` per query.
 * - The shop page filters its cards. Each card carries `searchText(...)` in a data attribute, and
 *   the page keeps the cards for which `matchesSearchText(text, query)` is true.
 *
 * A query matches a product when every word of the query (a token) is the start of some word of the
 * product's title, brand, categories or tags. Descriptions and benefits are not searched.
 */
import type { Collection, Product } from '../commerce/types';
import { routes, SEARCH_PARAM } from '../routes';
import { priceIsFrom, usd } from './card';

/** The fewest characters a query needs, after `normalize`. A shorter query finds nothing. */
export const SEARCH_MIN_CHARS = 2;

/** Most products the panel lists for one query. */
export const SEARCH_MAX_RESULTS = 6;

/** Width in pixels of the thumbnail each index entry carries. */
export const SEARCH_THUMBNAIL_WIDTH = 112;

/** The category that Shopify adds to every product on display. It is not a shop category, so it is not searched. */
const FRONTPAGE_HANDLE = 'frontpage';

/**
 * One product as the index file carries it, and as the panel shows it. Everything is plain data
 * (strings, booleans, arrays and null), so the entry survives a trip through JSON unchanged.
 */
export interface SearchEntry {
  readonly handle: string;
  readonly title: string;
  /** The brand, or null when the product has none. */
  readonly brand: string | null;
  /** The titles of all the categories of the product, in the order of the product's own list. */
  readonly categories: readonly string[];
  readonly tags: readonly string[];
  /** The price as the product cards print it, such as "$15.00". */
  readonly price: string;
  /** True when the variants cost different amounts, so the price is the lowest one ("Desde"). */
  readonly priceIsFrom: boolean;
  /** The address of the product page. */
  readonly url: string;
  /** The address of a thumbnail (see SEARCH_THUMBNAIL_WIDTH), or null when the product has no image. */
  readonly image: string | null;
}

/** The fields of a product that the search reads. A product and a search entry both fit. */
export interface SearchFields {
  readonly title: string;
  readonly brand?: string | null;
  readonly categories: readonly string[];
  readonly tags: readonly string[];
}

/**
 * The text in the form the search compares: lowercase, no accents (so "Proteína" and "proteina"
 * are the same), every run of characters that are not letters or digits turned into one space, and
 * no space at either end.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** The words of a text, normalized. No words for a text that has no letter or digit. */
function wordsOf(text: string): string[] {
  const normal = normalize(text);
  return normal === '' ? [] : normal.split(' ');
}

/**
 * The normalized text that a product is searched by: title, brand, categories and tags, in that
 * order, separated by one space. The shop cards carry it in a data attribute for
 * `matchesSearchText`.
 */
export function searchText(fields: SearchFields): string {
  return normalize(
    [
      fields.title,
      fields.brand ?? '',
      ...fields.categories,
      ...fields.tags,
    ].join(' '),
  );
}

/** True when the query is long enough to search with (SEARCH_MIN_CHARS characters after `normalize`). */
export function isSearchQuery(query: string): boolean {
  return normalize(query).length >= SEARCH_MIN_CHARS;
}

/** True when every token starts some word of the list. */
function everyTokenStartsAWord(
  words: readonly string[],
  tokens: readonly string[],
): boolean {
  return tokens.every((token) => words.some((word) => word.startsWith(token)));
}

/**
 * True when a product's search text (from `searchText`) matches the query: the query is long
 * enough and every one of its words starts some word of the text. False for a query that is too
 * short, so call `isSearchQuery` first to tell "no search" from "nothing found".
 */
export function matchesSearchText(text: string, query: string): boolean {
  if (!isSearchQuery(query)) return false;
  return everyTokenStartsAWord(text.split(' '), normalize(query).split(' '));
}

/** The titles of the categories of a product, in the order of the product's own list. A handle that names no category is skipped. */
export function categoryTitles(
  product: Pick<Product, 'collectionHandles'>,
  collections: readonly Pick<Collection, 'handle' | 'title'>[],
): string[] {
  const titles = new Map(
    collections
      .filter((collection) => collection.handle !== FRONTPAGE_HANDLE)
      .map((collection) => [collection.handle, collection.title] as const),
  );
  return product.collectionHandles.flatMap((handle) => {
    const title = titles.get(handle);
    return title === undefined ? [] : [title];
  });
}

/** The index entry of one product. `categories` are the category titles (see `categoryTitles`); `image` is the thumbnail address or null. */
export function buildSearchEntry(
  product: Product,
  categories: readonly string[],
  image: string | null,
): SearchEntry {
  return {
    handle: product.handle,
    title: product.title,
    brand: product.brand || null,
    categories: [...categories],
    tags: [...product.tags],
    price: usd(product.price.amount),
    priceIsFrom: priceIsFrom(product),
    url: routes.product(product.handle),
    image,
  };
}

/**
 * The index entries of a catalog, in catalog order. `imageUrlFor` gives the thumbnail address of
 * a product, or null for a product without an image.
 */
export function buildSearchIndex(
  products: readonly Product[],
  collections: readonly Pick<Collection, 'handle' | 'title'>[],
  imageUrlFor: (product: Product) => string | null,
): SearchEntry[] {
  return products.map((product) =>
    buildSearchEntry(
      product,
      categoryTitles(product, collections),
      imageUrlFor(product),
    ),
  );
}

/** An entry with its words worked out once, so each keystroke only compares. */
export interface SearchableEntry {
  readonly entry: SearchEntry;
  /** The normalized title, for the test "the query is the start of the title". */
  readonly title: string;
  /** The words of the title, the brand, the categories and the tags, in that order, one list each. */
  readonly groups: readonly (readonly string[])[];
}

/** Works out the words of every entry. Run it once when the index loads. */
export function prepareSearch(
  entries: readonly SearchEntry[],
): SearchableEntry[] {
  return entries.map((entry) => ({
    entry,
    title: normalize(entry.title),
    groups: [
      wordsOf(entry.title),
      wordsOf(entry.brand ?? ''),
      wordsOf(entry.categories.join(' ')),
      wordsOf(entry.tags.join(' ')),
    ],
  }));
}

/**
 * How well an entry matches, from 1 (best) to 5, or undefined when it does not match.
 * 1: the whole query is the start of the title. 2: every token starts a word of the title.
 * 3, 4, 5: every token starts a word of the title and brand, then also of the categories, then
 * also of the tags. The tier is the first one that holds.
 */
function tierOf(
  item: SearchableEntry,
  query: string,
  tokens: readonly string[],
): number | undefined {
  if (item.title.startsWith(query)) return 1;
  const words: string[] = [];
  for (const [position, group] of item.groups.entries()) {
    words.push(...group);
    if (everyTokenStartsAWord(words, tokens)) return position + 2;
  }
  return undefined;
}

/**
 * The entries that match the query, best tier first, at most `limit` (SEARCH_MAX_RESULTS by
 * default; pass the index size to count every match). Entries of the same tier keep the order of
 * `index`, which is the catalog order. A query that is too short (see `isSearchQuery`) finds nothing.
 */
export function searchEntries(
  index: readonly SearchableEntry[],
  query: string,
  limit: number = SEARCH_MAX_RESULTS,
): SearchEntry[] {
  if (!isSearchQuery(query)) return [];
  const normal = normalize(query);
  const tokens = normal.split(' ');
  const found: { tier: number; position: number; entry: SearchEntry }[] = [];
  index.forEach((item, position) => {
    const tier = tierOf(item, normal, tokens);
    if (tier !== undefined) found.push({ tier, position, entry: item.entry });
  });
  found.sort((a, b) => a.tier - b.tier || a.position - b.position);
  return found.slice(0, limit).map(({ entry }) => entry);
}

/** The search text in a query string (`?q=whey`), or "" when there is none. It is the text as typed, not normalized. */
export function searchFromQuery(search: string): string {
  return new URLSearchParams(search).get(SEARCH_PARAM) ?? '';
}

/**
 * The address `href` (an absolute one, such as `location.href`) with the search text in its `q`
 * parameter, for `history.replaceState`. A text with no characters but spaces removes the
 * parameter. Other parameters and the fragment stay.
 */
export function withSearchQuery(href: string, query: string): URL {
  const url = new URL(href);
  if (query.trim() === '') url.searchParams.delete(SEARCH_PARAM);
  else url.searchParams.set(SEARCH_PARAM, query);
  return url;
}
