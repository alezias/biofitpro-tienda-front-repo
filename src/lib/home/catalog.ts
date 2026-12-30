/**
 * What the home page shows from the catalog: the category tiles with their product counts, the
 * products its lists name and the hero's product card. The entries home.yaml names are read one by one,
 * by name, so a CMS can list those documents for the page. The readers are passed in, so the rules
 * can be tested without Astro. A handle that names nothing in the catalog stops the build, and the
 * message names the handle. A hidden product or category is skipped: its pick stays in the file for
 * when it is shown again.
 */
import type { ImageMetadata } from 'astro';
import type { z } from 'astro/zod';
import { isListed } from '../catalog/listed-categories';
import type { CatalogRef } from '../commerce/schema';
import type { Collection, CommerceProvider, Product } from '../commerce/types';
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

/** A link to a catalog entry as home.yaml parses it. */
export type CatalogLink = z.output<CatalogRef>;

function handleOf(link: CatalogLink): string {
  return typeof link === 'string' ? link : link.id;
}

/** Reads the entry with this handle, or stops with a message that names the handle and the file to add. */
async function readByName<T>(
  read: (handle: string) => Promise<T | null>,
  handle: string,
  kind: 'category' | 'product',
): Promise<T> {
  const found = await read(handle);
  if (found) return found;
  const file =
    kind === 'category'
      ? `src/content/categories/${handle}.yaml`
      : `src/content/products/${handle}.md`;
  throw new Error(
    `home.yaml: no ${kind} with the handle "${handle}". Check the handle or add ${file}.`,
  );
}

/**
 * The category tiles, in the order of the links. Each count is the products listed in that category. A
 * hidden category, or one with no product on sale, has no tile: its pick stays in the file for when it is shown.
 */
export async function categoryTiles(
  links: readonly CatalogLink[],
  getCollection: CommerceProvider['getCollection'],
  products: readonly Product[],
): Promise<CategoryTile[]> {
  const tiles = await Promise.all(
    links.map(async (link): Promise<CategoryTile | undefined> => {
      const handle = handleOf(link);
      const category = await readByName(
        (name) => getCollection(name, { drafts: true }),
        handle,
        'category',
      );
      if (!isListed(category, products)) return undefined;
      return {
        handle,
        title: category.title,
        count: products.filter((p) => p.collectionHandles.includes(handle))
          .length,
        accent: category.accent ?? 'default',
        icon: category.icon ?? 'leaf',
        href: routes.category(handle),
      };
    }),
  );
  return tiles.filter((tile): tile is CategoryTile => tile !== undefined);
}

/** Most combos the Combos section shows. */
const COMBOS_LIMIT = 3;

/** The products flagged as combos, in catalog order (the catalog loads them sorted by `order`), at most COMBOS_LIMIT. */
export function comboProducts(products: readonly Product[]): Product[] {
  return products.filter((p) => p.isCombo === true).slice(0, COMBOS_LIMIT);
}

/** A product by name, read with the hidden ones too, so that a hidden pick is not taken for a wrong handle. */
function pickedProduct(
  getProduct: CommerceProvider['getProduct'],
  link: CatalogLink,
): Promise<Product> {
  return readByName(
    (handle) => getProduct(handle, { drafts: true }),
    handleOf(link),
    'product',
  );
}

/** The product whose card sits on the hero photo. Unset (missing or empty) or hidden means no card. */
export async function heroProduct(
  getProduct: CommerceProvider['getProduct'],
  link: CatalogLink | undefined,
): Promise<Product | undefined> {
  if (!link) return undefined;
  const product = await pickedProduct(getProduct, link);
  return product.draft ? undefined : product;
}

/** The shown products a list of links names (hero packshots, Destacados), in the order of the links. Unset means none. */
export async function linkedProducts(
  getProduct: CommerceProvider['getProduct'],
  links: readonly CatalogLink[] | undefined,
): Promise<Product[]> {
  const picked = await Promise.all(
    (links ?? []).map((link) => pickedProduct(getProduct, link)),
  );
  return picked.filter((product) => !product.draft);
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
