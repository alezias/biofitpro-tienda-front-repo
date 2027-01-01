/**
 * What the site asks of a catalog source: whatever fills the `products` and `categories` content
 * collections. The files of this repository are one (src/content.config.ts); a catalog kept somewhere
 * else is registered in ./sources.ts.
 */
import type { Loader } from 'astro/loaders';
import type { CatalogRefs } from '../pages/schemas/sections';
import type { catalogSchemas, ImageSrc } from './schema';

export interface CatalogSource {
  loader(kind: 'products' | 'categories'): Loader;
  /**
   * The picture type and the category links of the entries, and the fields this source fills. `image`
   * is the schema helper Astro hands a collection.
   */
  schema(
    image: () => ImageSrc,
  ): Omit<Parameters<typeof catalogSchemas>[0], 'language'>;
  /** What the build checks about the SKUs, besides that none repeats. */
  skuRules: { format: boolean; categoriesDir?: string };
  /** How a page links to an entry. Left out, a page holds its handle as plain text. */
  pageLinks?: CatalogRefs;
}

/** A catalog kept outside this repository. */
export interface RemoteSource extends CatalogSource {
  /** The value of COMMERCE_PROVIDER that picks it. */
  name: string;
  /**
   * Its own checkout, the default while it is the catalog: the value of CHECKOUT_PROVIDER, which
   * src/lib/ui/hosted-checkouts.ts knows too, and why no other catalog can use it.
   */
  checkout?: { name: string; reason: string };
}
