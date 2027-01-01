/**
 * Provider selection for the pages.
 *
 * The catalog always comes from the `products` / `categories` content collections
 * (src/content.config.ts). COMMERCE_PROVIDER decides what fills them: the files in
 * src/content/ (`content`, the default), editable in git or a CMS, or a source
 * registered in ./sources.ts, fetched at build time.
 * Checkout is not part of this provider. It is runtime code in the browser, chosen
 * separately by CHECKOUT_PROVIDER (see ./env.ts): a WhatsApp order message
 * (../checkout/whatsapp.ts) or a hosted checkout (../ui/hosted-checkouts.ts).
 */

import * as content from './content';
import { checkoutProviderName } from './env';
import type { CommerceProvider } from './types';

export const checkoutProvider = checkoutProviderName();

export const commerce: CommerceProvider = {
  listProducts: content.listProducts,
  getProduct: content.getProduct,
  listCollections: content.listCollections,
  getCollection: content.getCollectionByHandle,
};

export * from './types';
