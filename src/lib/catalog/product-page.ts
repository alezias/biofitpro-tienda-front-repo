/**
 * Pure helpers of the product page: the breadcrumb, the facts line under the title and the products
 * shown after it.
 */
import type { Collection, Product } from '../commerce/types';
import { routes } from '../routes';
import { fill } from '../text';
import { firstInOrder } from './listing';

/** One item of the breadcrumb; the last one, the current page, has no link. */
export interface Crumb {
  label: string;
  href?: string;
}

/**
 * The breadcrumb of a product page: home, the shop, the product's category when it has one that
 * exists, and the product. A product with no category (or whose category file is gone) skips that
 * step instead of showing an empty link.
 */
export function productCrumbs(
  product: Pick<Product, 'title'>,
  category: Pick<Collection, 'title' | 'handle'> | null,
  homeLabel: string,
  shopLabel: string,
): Crumb[] {
  return [
    { label: homeLabel, href: routes.home() },
    { label: shopLabel, href: routes.shop() },
    ...(category
      ? [{ label: category.title, href: routes.category(category.handle) }]
      : []),
    { label: product.title },
  ];
}

/**
 * The short trail phones show instead of the full route: the linked items between the home page
 * (the logo goes home) and the page itself (the title sits below the trail).
 */
export function phoneTrail(items: readonly Crumb[]): Crumb[] {
  return items.slice(1, -1).filter((item) => item.href !== undefined);
}

/**
 * The facts line under the title: the net content, then the servings, joined with " · ". A missing part
 * is left out, so a product without either shows an empty line.
 */
export function productFacts(
  product: Pick<Product, 'size' | 'servings'>,
  servingsTemplate: string,
): string {
  const parts: string[] = [];
  if (product.size) parts.push(product.size);
  if (product.servings !== undefined) {
    parts.push(fill(servingsTemplate, { servings: product.servings }));
  }
  return parts.join(' · ');
}

/**
 * The catalog with the picked products of `category` first (see firstInOrder), counting only the products
 * of that category: a picked name of another product is ignored. A category with no list keeps the catalog order.
 */
export function categoryOrder(
  catalog: readonly Product[],
  category: Pick<Collection, 'handle' | 'firstProducts'> | null | undefined,
): Product[] {
  if (!category?.firstProducts) return [...catalog];
  const members = new Set(
    catalog
      .filter((p) => p.collectionHandles.includes(category.handle))
      .map((p) => p.handle),
  );
  return firstInOrder(
    catalog,
    category.firstProducts.filter((handle) => members.has(handle)),
  );
}

/**
 * Up to `count` other products: first those sharing a category with the product, in the order the
 * catalog gives, then, when the categories do not fill the count, the rest of the catalog in the same
 * order, so a product from a small category still shows a full row. The product itself is left out.
 * With the product's category, its picked products (`firstProducts`) come first in that order.
 */
export function relatedProducts(
  catalog: readonly Product[],
  product: Pick<Product, 'handle' | 'collectionHandles'>,
  count: number,
  category?: Pick<Collection, 'handle' | 'firstProducts'> | null,
): Product[] {
  if (count <= 0) return [];
  const categories = new Set(product.collectionHandles);
  const others = categoryOrder(catalog, category).filter(
    (p) => p.handle !== product.handle,
  );
  const sameCategory = others.filter((p) =>
    p.collectionHandles.some((handle) => categories.has(handle)),
  );
  const rest = others.filter((p) => !sameCategory.includes(p));
  return [...sameCategory, ...rest].slice(0, count);
}
