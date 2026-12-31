/**
 * Content provider — reads the catalog from the `products` and `categories`
 * content collections (src/content.config.ts). Whatever fills them (local
 * Markdown/YAML files, or a remote source's loader at build time), pages get the same
 * provider-agnostic `Product` / `Collection` shapes.
 */

import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { type FilledVariant, fillCodes } from './codes';
import type {
  Collection,
  Money,
  Product,
  ProductImage,
  ProductVariant,
} from './types';

type ProductEntry = CollectionEntry<'products'>;
type CategoryEntry = CollectionEntry<'categories'>;
type ImageData = ProductEntry['data']['images'][number];

/** True when a local image carries Astro's build data, not just its path. The schema types it loosely. */
function isBuildImage(src: { src: string }): src is ImageMetadata {
  return (
    'width' in src &&
    typeof src.width === 'number' &&
    'height' in src &&
    typeof src.height === 'number' &&
    'format' in src &&
    typeof src.format === 'string'
  );
}

function imageOf(image: ImageData): ProductImage {
  if (typeof image.src === 'string') return { src: image.src, alt: image.alt };
  if (isBuildImage(image.src)) {
    return { src: image.src.src, alt: image.alt, source: image.src };
  }
  return { src: image.src.src, alt: image.alt };
}

/** Markdown → plain text, good enough for meta descriptions and the search index. */
function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`#>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Products: the lowest `order` first. A product with no number goes before the numbered ones, and products that tie (or have none) by file name. */
function byProductOrder(a: ProductEntry, b: ProductEntry): number {
  const ao = a.data.order;
  const bo = b.data.order;
  if (ao === bo) return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  if (ao === undefined) return -1;
  if (bo === undefined) return 1;
  return ao - bo;
}

/** Categories: the lowest `order` first. A category with no number goes last, and categories that tie (or have none) by file name. */
function byCategoryOrder(a: CategoryEntry, b: CategoryEntry): number {
  const ao = a.data.order ?? Number.POSITIVE_INFINITY;
  const bo = b.data.order ?? Number.POSITIVE_INFINITY;
  return ao === bo ? a.id.localeCompare(b.id) : ao - bo;
}

/**
 * The price of a product that stores none: the lowest variant price. Available variants come first, so
 * the price shown is one a customer can pay; all variants count only when none is available.
 */
export function lowestVariantPrice(
  variants: Pick<ProductVariant, 'price' | 'available'>[],
): Money {
  const available = variants.filter((v) => v.available);
  const pool = available.length > 0 ? available : variants;
  let cheapest: Money | undefined;
  for (const v of pool) {
    if (!cheapest || v.price.amount < cheapest.amount) cheapest = v.price;
  }
  if (!cheapest)
    throw new Error('A product needs at least one variant to have a price');
  return { amount: cheapest.amount, currency: cheapest.currency };
}

/**
 * The items of a text list without the blank ones. A form that adds a list item and leaves it empty
 * saves "" (or spaces); the site would draw an empty bullet or chip for it.
 */
function filled(items: readonly string[]): string[] {
  return items.filter((item) => item.trim() !== '');
}

export function toProduct(entry: ProductEntry): Product {
  const d = entry.data;
  const body = entry.body ?? '';
  const codes = fillCodes(entry.id, d);
  return {
    id: d.id || entry.id,
    handle: entry.id,
    title: d.title,
    sku: codes.sku,
    // Internal fields (reviewNote, catalogPage) are left out on purpose: they never reach the site.
    // `||`, not `??`: a form that clears an optional field may save it as an empty string.
    description: d.description || plainText(body),
    descriptionHtml: d.descriptionHtml || entry.rendered?.html || undefined,
    images: d.images.map(imageOf),
    // Local files store no price (the schema refuses one), so it is the lowest variant price. A remote source may send its own.
    price: d.price ?? lowestVariantPrice(d.variants),
    compareAtPrice: d.compareAtPrice,
    variants: d.variants.map(({ price, available }, index) => {
      // The filled codes are in the stored order, so each variant has its own at the same place.
      const { id, sku, title, idFilled } = codes.variants[
        index
      ] as FilledVariant;
      return {
        id,
        sku,
        title,
        price,
        available,
        ...(idFilled && { idFilled }),
      };
    }),
    tags: filled(d.tags),
    collectionHandles: filled(
      d.categories.map((c) => (typeof c === 'string' ? c : c.id)),
    ),
    // Empty text from a form that cleared the field means unset, as for the description.
    brand: d.brand || undefined,
    size: d.size || undefined,
    servings: d.servings,
    benefits: d.benefits && filled(d.benefits),
    includes: d.includes && filled(d.includes),
    isCombo: d.isCombo,
    promo: d.promo || undefined,
    variantKind: d.variantKind,
    ...(d.draft && { draft: true }),
  };
}

export function toCollection(entry: CategoryEntry): Collection {
  const d = entry.data;
  return {
    id: d.id || entry.id,
    handle: entry.id,
    title: d.title,
    description: d.description,
    image: d.image ? imageOf(d.image) : undefined,
    accent: d.accent,
    icon: d.icon,
    order: d.order,
    ...(d.draft && { draft: true }),
  };
}

/**
 * The catalog in listing order. A hidden product (`draft`) is in no list unless `drafts` asks for it:
 * only the code that must still know about one does.
 */
export async function listProducts(
  opts: { collection?: string; limit?: number; drafts?: boolean } = {},
): Promise<Product[]> {
  let out = (await getCollection('products'))
    .filter((entry) => opts.drafts || !entry.data.draft)
    .sort(byProductOrder)
    .map(toProduct);
  const { collection } = opts;
  if (collection)
    out = out.filter((p) => p.collectionHandles.includes(collection));
  return opts.limit ? out.slice(0, opts.limit) : out;
}

/** One product by handle; null for a handle that names none, and for a hidden product unless `drafts` asks for it. */
export async function getProduct(
  handle: string,
  opts: { drafts?: boolean } = {},
): Promise<Product | null> {
  const entry = await getEntry('products', handle);
  if (!entry || (entry.data.draft && !opts.drafts)) return null;
  return toProduct(entry);
}

/** The categories in listing order. A hidden one (`draft`) is left out unless `drafts` asks for it. */
export async function listCollections(
  opts: { drafts?: boolean } = {},
): Promise<Collection[]> {
  return (await getCollection('categories'))
    .filter((entry) => opts.drafts || !entry.data.draft)
    .sort(byCategoryOrder)
    .map(toCollection);
}

/** One category by handle; null for a handle that names none, and for a hidden one unless `drafts` asks for it. */
export async function getCollectionByHandle(
  handle: string,
  opts: { drafts?: boolean } = {},
): Promise<Collection | null> {
  const entry = await getEntry('categories', handle);
  if (!entry || (entry.data.draft && !opts.drafts)) return null;
  return toCollection(entry);
}
