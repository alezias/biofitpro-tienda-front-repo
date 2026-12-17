/**
 * Content Loader API loaders that fill the `products` and `categories`
 * collections from the Shopify Storefront API at build time
 * (https://docs.astro.build/en/reference/content-loader-reference/).
 * Used only when COMMERCE_PROVIDER=shopify; see src/content.config.ts.
 */
import type { Loader, LoaderContext } from 'astro/loaders';
import {
  categoryEntryData,
  fetchShopifyCollections,
  fetchShopifyProducts,
  productEntryData,
  type ShopifyClientOptions,
} from './shopify';

type Kind = 'products' | 'categories';

async function fetchEntries(kind: Kind, options: ShopifyClientOptions) {
  if (kind === 'products') {
    const products = await fetchShopifyProducts(options);
    return products.map((p, i) => ({
      id: p.handle,
      data: productEntryData(p, i),
    }));
  }
  const collections = await fetchShopifyCollections(options);
  return collections.map((c, i) => ({
    id: c.handle,
    data: categoryEntryData(c, i),
  }));
}

/** Loads one collection's entries into the store. Exported for tests. */
export async function loadShopifyEntries(
  kind: Kind,
  context: Pick<
    LoaderContext,
    'store' | 'parseData' | 'generateDigest' | 'logger'
  >,
  options: ShopifyClientOptions = {},
): Promise<void> {
  const entries = await fetchEntries(kind, options);
  context.store.clear();
  for (const entry of entries) {
    const data = await context.parseData(entry);
    context.store.set({
      id: entry.id,
      data,
      digest: context.generateDigest(data),
    });
  }
  context.logger.info(`Loaded ${entries.length} ${kind} from Shopify`);
}

export function shopifyLoader(
  kind: Kind,
  options: ShopifyClientOptions = {},
): Loader {
  return {
    name: `shopify-${kind}`,
    load: (context) => loadShopifyEntries(kind, context, options),
  };
}
