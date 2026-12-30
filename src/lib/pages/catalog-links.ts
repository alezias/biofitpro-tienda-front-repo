/**
 * Links in page copy that name a catalog page: /tienda/<category>/ and /producto/<product>/. A page
 * calls assertCatalogLinks() while it renders, so a link to a category or product that does not
 * exist stops the build with the address in the message, instead of shipping a link to the 404 page.
 * So does a link to a hidden category or product, which has no page; the message names it.
 */
import type { Collection, Product } from '../commerce/types';
import { message } from '../content-messages';
import { COMBOS_SEGMENT } from '../routes';

/** The catalog the page loads: every category and every product, the hidden ones too. */
export interface CatalogHandles {
  readonly categories: readonly Pick<
    Collection,
    'handle' | 'title' | 'draft'
  >[];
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
  const categories = new Set([
    ...catalog.categories.filter((c) => !c.draft).map((c) => c.handle),
    COMBOS_SEGMENT,
  ]);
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

/**
 * The hidden category or product an address leads to, with the message key that tells it, when it leads
 * to one; undefined for any other address.
 */
function hiddenTargetOf(
  link: string,
  catalog: CatalogHandles,
):
  | { key: 'hiddenCategoryLink' | 'hiddenProductLink'; title: string }
  | undefined {
  const [, kind, segment = ''] = CATALOG_PATH.exec(link) ?? [];
  const handle = handleOf(segment);
  if (kind === 'tienda') {
    const category = catalog.categories.find(
      (c) => c.draft && c.handle === handle,
    );
    return category && { key: 'hiddenCategoryLink', title: category.title };
  }
  if (kind === 'producto') {
    const product = catalog.products.find(
      (p) => p.draft && p.handle === handle,
    );
    return product && { key: 'hiddenProductLink', title: product.title };
  }
  return undefined;
}

/**
 * Stops the build when `copy` links to a category or product with no page; `file` names the copy file.
 * A link to a hidden category or product is told in Spanish and then in English, since the page that
 * throws does not know the editor's language.
 */
export function assertCatalogLinks(
  copy: unknown,
  catalog: CatalogHandles,
  file: string,
): void {
  const missing = missingCatalogLinks(copy, catalog);
  for (const link of missing) {
    const hidden = hiddenTargetOf(link, catalog);
    if (hidden) {
      const name = file.replace('src/content/', '').replace('.yaml', '');
      const values = { file: name, link, title: hidden.title };
      throw new Error(
        `${message(hidden.key, 'es', values)} / ${message(hidden.key, 'en', values)}`,
      );
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `${file}: no category or product for ${missing.join(', ')}. Check the address or add the file under src/content/categories/ or src/content/products/.`,
    );
  }
}
