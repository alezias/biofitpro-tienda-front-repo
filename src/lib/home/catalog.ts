/**
 * What the home page shows from the catalog: the category tiles with their product counts, the
 * featured products and the hero's product card. Pure functions over the products and categories
 * the page loads, so the rules can be tested without Astro. A handle that names nothing in the
 * catalog stops the build, and the message names the handle.
 */
import type { ImageMetadata } from 'astro';
import type { Collection, Product } from '../commerce/types';
import { routes } from '../routes';

export type Accent = NonNullable<Collection['accent']>;

export interface CategoryTile {
  handle: string;
  title: string;
  count: number;
  accent: Accent;
  icon: NonNullable<Collection['icon']>;
  href: string;
}

/** Finds the entry with this handle, or stops with a message that names the handle and the file to add. */
function findByHandle<T extends { handle: string }>(
  items: readonly T[],
  handle: string,
  kind: 'category' | 'product',
): T {
  const found = items.find((item) => item.handle === handle);
  if (found) return found;
  const file =
    kind === 'category'
      ? `src/content/categories/${handle}.yaml`
      : `src/content/products/${handle}.md`;
  throw new Error(
    `home.yaml: no ${kind} with the handle "${handle}". Check the handle or add ${file}.`,
  );
}

/** "1 producto" or "3 productos": the count with its noun in the right number. */
export function productsLabel(count: number): string {
  return count === 1 ? '1 producto' : `${count} productos`;
}

/** The category tiles, in the order of the handles. Each count is the products listed in that category. */
export function categoryTiles(
  handles: readonly string[],
  categories: readonly Collection[],
  products: readonly Product[],
): CategoryTile[] {
  return handles.map((handle) => {
    const category = findByHandle(categories, handle, 'category');
    return {
      handle,
      title: category.title,
      count: products.filter((p) => p.collectionHandles.includes(handle))
        .length,
      accent: category.accent ?? 'default',
      icon: category.icon ?? 'leaf',
      href: routes.category(handle),
    };
  });
}

/** Most products the Destacados section shows. */
const FEATURED_LIMIT = 8;

/** The products flagged as featured, in catalog order, at most FEATURED_LIMIT of them. */
export function featuredProducts(products: readonly Product[]): Product[] {
  return products.filter((p) => p.featured === true).slice(0, FEATURED_LIMIT);
}

/** Most combos the Combos section shows. */
const COMBOS_LIMIT = 3;

/** The products flagged as combos, in catalog order (the catalog loads them sorted by `order`), at most COMBOS_LIMIT. */
export function comboProducts(products: readonly Product[]): Product[] {
  return products.filter((p) => p.isCombo === true).slice(0, COMBOS_LIMIT);
}

/** The product whose card sits on the hero photo. Unset (missing or empty) means no card. */
export function heroProduct(
  products: readonly Product[],
  handle: string | undefined,
): Product | undefined {
  if (!handle) return undefined;
  return findByHandle(products, handle, 'product');
}

/** The products of the producto hero's packshots, in the order of the handles. Unset means none. */
export function heroPackshots(
  products: readonly Product[],
  handles: readonly string[] | undefined,
): Product[] {
  return (handles ?? []).map((handle) =>
    findByHandle(products, handle, 'product'),
  );
}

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

/** The build data of a local image, which `<Image>` optimizes; undefined for a plain URL. */
export function buildImage(
  src: { src: string } | string,
): ImageMetadata | undefined {
  if (typeof src === 'string') return undefined;
  return isBuildImage(src) ? src : undefined;
}
