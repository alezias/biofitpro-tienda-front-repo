/**
 * Links in page copy that name a catalog page: /tienda/<category>/ and /producto/<product>/. A page
 * calls assertCatalogLinks() while it renders, so a link to a category or product that does not
 * exist stops the build with the address in the message, instead of shipping a link to the 404 page.
 */
import { COMBOS_SEGMENT } from '../routes';

/** The handles that have a page, read from the catalog the page loads. */
export interface CatalogHandles {
  readonly categories: readonly string[];
  readonly products: readonly string[];
}

/** A catalog address, with an optional trailing slash, query or fragment: kind and handle. */
const CATALOG_PATH = /^\/(tienda|producto)\/([^/?#]+)\/?(?:[?#].*)?$/;

/** Every string in a parsed copy file, at any depth, in document order. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(stringsIn);
  }
  return [];
}

function handleOf(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // A malformed escape names no handle; keeping it as it is reports it as missing.
    return segment;
  }
}

/** The catalog addresses in `copy` whose category or product does not exist, each once, in order. */
export function missingCatalogLinks(
  copy: unknown,
  catalog: CatalogHandles,
): string[] {
  const categories = new Set([...catalog.categories, COMBOS_SEGMENT]);
  const products = new Set(catalog.products);
  const missing = stringsIn(copy).filter((text) => {
    const match = CATALOG_PATH.exec(text);
    if (!match) return false;
    const [, kind, segment = ''] = match;
    const known = kind === 'tienda' ? categories : products;
    return !known.has(handleOf(segment));
  });
  return [...new Set(missing)];
}

/** Stops the build when `copy` links to a category or product that does not exist; `file` names the copy file. */
export function assertCatalogLinks(
  copy: unknown,
  catalog: CatalogHandles,
  file: string,
): void {
  const missing = missingCatalogLinks(copy, catalog);
  if (missing.length > 0) {
    throw new Error(
      `${file}: no category or product for ${missing.join(', ')}. Check the address or add the file under src/content/categories/ or src/content/products/.`,
    );
  }
}
