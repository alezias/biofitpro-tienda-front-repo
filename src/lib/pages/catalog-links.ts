/**
 * Links in page copy that name a catalog page: /tienda/<category>/ and /producto/<product>/. A page
 * calls assertCatalogLinks() while it renders, so a link to a category or product that does not
 * exist stops the build with the address in the message, instead of shipping a link to the 404 page.
 * So does a link to a hidden product, which has no page; the message names the product.
 */
import type { Product } from '../commerce/types';
import { message } from '../content-messages';
import { COMBOS_SEGMENT } from '../routes';

/** The catalog the page loads: the category handles, and every product, the hidden ones too. */
export interface CatalogHandles {
  readonly categories: readonly string[];
  readonly products: readonly Pick<Product, 'handle' | 'title' | 'draft'>[];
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

/** The catalog addresses in `copy` whose category or product has no page, each once, in order. */
export function missingCatalogLinks(
  copy: unknown,
  catalog: CatalogHandles,
): string[] {
  const categories = new Set([...catalog.categories, COMBOS_SEGMENT]);
  const products = new Set(
    catalog.products.filter((p) => !p.draft).map((p) => p.handle),
  );
  const missing = stringsIn(copy).filter((text) => {
    const match = CATALOG_PATH.exec(text);
    if (!match) return false;
    const [, kind, segment = ''] = match;
    const known = kind === 'tienda' ? categories : products;
    return !known.has(handleOf(segment));
  });
  return [...new Set(missing)];
}

/** The hidden product an address leads to, when it leads to one. */
function hiddenProduct(
  link: string,
  catalog: CatalogHandles,
): CatalogHandles['products'][number] | undefined {
  const [, kind, segment = ''] = CATALOG_PATH.exec(link) ?? [];
  if (kind !== 'producto') return undefined;
  const handle = handleOf(segment);
  return catalog.products.find((p) => p.draft && p.handle === handle);
}

/**
 * Stops the build when `copy` links to a category or product with no page; `file` names the copy file.
 * A link to a hidden product is told in Spanish and then in English, since the page that throws does
 * not know the editor's language.
 */
export function assertCatalogLinks(
  copy: unknown,
  catalog: CatalogHandles,
  file: string,
): void {
  const missing = missingCatalogLinks(copy, catalog);
  for (const link of missing) {
    const hidden = hiddenProduct(link, catalog);
    if (hidden) {
      const name = file.replace('src/content/', '').replace('.yaml', '');
      const values = { file: name, link, title: hidden.title };
      throw new Error(
        `${message('hiddenProductLink', 'es', values)} / ${message('hiddenProductLink', 'en', values)}`,
      );
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `${file}: no category or product for ${missing.join(', ')}. Check the address or add the file under src/content/categories/ or src/content/products/.`,
    );
  }
}
