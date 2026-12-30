/**
 * The sitemap of the site, and the list of the pages the build writes. The catalog lists come in as
 * arguments, so the endpoint and the tests share this code.
 */
import { hasCombos } from '../catalog/listing';
import type { Collection, Product } from '../commerce/types';
import { routes } from '../routes';

/**
 * The paths of the pages the build writes for these categories and products: the fixed pages, the combos
 * page when the catalog has a combo, then one page per category and per product, in the order given, the
 * contact and about pages, and one page per information page.
 */
export function pagePaths(
  collections: readonly Pick<Collection, 'handle'>[],
  products: readonly Pick<Product, 'handle' | 'isCombo'>[],
  infoPages: readonly { readonly id: string }[] = [],
): string[] {
  return [
    routes.home(),
    routes.shop(),
    ...(hasCombos(products) ? [routes.combos()] : []),
    ...collections.map((collection) => routes.category(collection.handle)),
    ...products.map((product) => routes.product(product.handle)),
    routes.about(),
    routes.contact(),
    ...infoPages.map((page) => routes.info(page.id)),
  ];
}

/** The sitemap XML of the sitemaps.org protocol. Each path is resolved against the site address. */
export function sitemapXml(site: URL, paths: readonly string[]): string {
  const entries = paths.map(
    (path) => `  <url><loc>${new URL(path, site).href}</loc></url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}
