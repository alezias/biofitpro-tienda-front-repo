/**
 * Which categories the lists show: the chips of Tienda and of the 404 page, the footer, the search
 * suggestions, the cart's empty state, the home tiles and the sitemap. A category is listed when it is
 * not hidden (`draft`) and a product on sale is in it. A category with no such product keeps its page,
 * so a link to it still works; it comes back to the lists with its first product on sale. Pure, so the
 * build and the tests share one definition.
 */
import type { Collection, Product } from '../commerce/types';

/** True when a category belongs in the lists: not hidden, and at least one product on sale is in it. */
export function isListed(
  collection: Pick<Collection, 'handle' | 'draft'>,
  products: readonly Pick<Product, 'collectionHandles'>[],
): boolean {
  return (
    collection.draft !== true &&
    products.some((product) =>
      product.collectionHandles.includes(collection.handle),
    )
  );
}

/** The categories of `collections` that the lists show, in their order. `products` are the products on sale. */
export function listedCategories<
  T extends Pick<Collection, 'handle' | 'draft'>,
>(
  collections: readonly T[],
  products: readonly Pick<Product, 'collectionHandles'>[],
): T[] {
  return collections.filter((collection) => isListed(collection, products));
}
