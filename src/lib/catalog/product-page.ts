/**
 * Pure helpers of the product page: the facts line under the title and the products shown after it.
 */
import type { Product } from '../commerce/types';
import { fill } from '../text';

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
 * Up to `count` other products of one of the product's categories, in the order the catalog gives.
 * The product itself is left out. A product without categories has no related products.
 */
export function relatedProducts(
  catalog: readonly Product[],
  product: Pick<Product, 'handle' | 'collectionHandles'>,
  count: number,
): Product[] {
  if (count <= 0) return [];
  const categories = new Set(product.collectionHandles);
  return catalog
    .filter(
      (p) =>
        p.handle !== product.handle &&
        p.collectionHandles.some((handle) => categories.has(handle)),
    )
    .slice(0, count);
}
