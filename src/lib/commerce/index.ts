/**
 * Provider selection — the only place that knows which backend is active.
 *
 * The catalog always comes from the `products` / `categories` content collections
 * (src/content.config.ts). COMMERCE_PROVIDER decides what fills them:
 *   content (default)  Markdown/YAML files in src/content/ — editable in git or a CMS
 *   shopify            the Shopify Storefront API, fetched at build time; also needs
 *                      PUBLIC_SHOPIFY_DOMAIN and PUBLIC_SHOPIFY_STOREFRONT_TOKEN
 * Checkout is not part of this provider. It is runtime code in the browser, chosen separately
 * by CHECKOUT_PROVIDER (see ./env.ts): Shopify's hosted checkout (../checkout/shopify-cart.ts)
 * or a WhatsApp order message (../checkout/whatsapp.ts).
 */

import * as content from './content';
import { checkoutProviderName, commerceProviderName } from './env';
import type { CommerceProvider } from './types';

export const checkoutProvider = checkoutProviderName();

/**
 * Whether the hand-picked lists (`firstProducts` of a category, `firstCombos` of the listing copy) are read. The
 * Shopify catalog keeps its own order, so with it they are not.
 */
export const readsPickedLists = commerceProviderName() === 'content';

export const commerce: CommerceProvider = {
  listProducts: content.listProducts,
  getProduct: content.getProduct,
  listCollections: content.listCollections,
  getCollection: content.getCollectionByHandle,
};

export * from './types';
