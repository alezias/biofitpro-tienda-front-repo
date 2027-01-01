/**
 * The product index the searches read, on the browser side: the file is fetched, its shape is checked
 * and the entries are prepared for searching. It is fetched once for the whole page, so every search
 * box and the results page share it. The searching itself is src/lib/catalog/search.ts.
 */
import {
  prepareSearch,
  type SearchableEntry,
  type SearchEntry,
} from '../catalog/search';
import { isRecord, isText } from '../text';

/** True for an address on this site ("/producto/x/"): one slash first, and not "//host". */
function isLocalPath(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//');
}

/** True when the value has the shape of an index entry (see SearchEntry) and its address stays on this site. */
export function isSearchEntry(value: unknown): value is SearchEntry {
  if (!isRecord(value)) return false;
  const { handle, title, brand, categories, tags, price, priceIsFrom, url } =
    value;
  const { image } = value;
  const textList = (list: unknown): boolean =>
    Array.isArray(list) && list.every(isText);
  return (
    isText(handle) &&
    isText(title) &&
    (brand === null || isText(brand)) &&
    textList(categories) &&
    textList(tags) &&
    isText(price) &&
    typeof priceIsFrom === 'boolean' &&
    isText(url) &&
    isLocalPath(url) &&
    (image === null || isText(image))
  );
}

/** The entries of the index file (`{ "entries": [...] }`), leaving out any that has the wrong shape; null when the file is not an index. */
export function parseIndex(value: unknown): SearchEntry[] | null {
  if (!isRecord(value) || !Array.isArray(value.entries)) return null;
  return value.entries.filter(isSearchEntry);
}

/**
 * A function that loads the index once. The first call fetches it and the rest share that request
 * and then its answer, so the browser (and its HTTP cache) is asked a single time. A failed load
 * gives null and is not kept: the next call asks again.
 */
export function createIndexLoader(
  url: string,
  fetchFn: typeof fetch = fetch,
): () => Promise<SearchableEntry[] | null> {
  let pending: Promise<SearchableEntry[] | null> | undefined;
  const fetchIndex = async (): Promise<SearchableEntry[] | null> => {
    try {
      const response = await fetchFn(url);
      if (!response.ok) return null;
      const entries = parseIndex(await response.json());
      return entries === null ? null : prepareSearch(entries);
    } catch {
      return null;
    }
  };
  return () => {
    pending ??= fetchIndex().then((loaded) => {
      if (loaded === null) pending = undefined;
      return loaded;
    });
    return pending;
  };
}

const sharedLoaders = new Map<
  string,
  { fetchFn: typeof fetch; load: () => Promise<SearchableEntry[] | null> }
>();

/**
 * The loader that every search box on the page shares for one index address, so two boxes ask for
 * the file once. A different `fetchFn` for the same address (a test double) gets a fresh loader.
 */
export function sharedIndexLoader(
  url: string,
  fetchFn: typeof fetch = fetch,
): () => Promise<SearchableEntry[] | null> {
  const known = sharedLoaders.get(url);
  if (known?.fetchFn === fetchFn) return known.load;
  const load = createIndexLoader(url, fetchFn);
  sharedLoaders.set(url, { fetchFn, load });
  return load;
}
