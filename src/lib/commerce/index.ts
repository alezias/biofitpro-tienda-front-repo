/**
 * Provider selection — the only place that knows which backend is active.
 *
 * The catalog always comes from the `products` / `categories` content collections
 * (src/content.config.ts). COMMERCE_PROVIDER decides what fills them:
 *   content (default)  Markdown/YAML files in src/content/ — editable in git or a CMS
 *   shopify            the Shopify Storefront API, fetched at build time; also needs
 *                      PUBLIC_SHOPIFY_DOMAIN and PUBLIC_SHOPIFY_STOREFRONT_TOKEN
 * Checkout is runtime code, chosen separately by CHECKOUT_PROVIDER (see ./env.ts):
 * Shopify's hosted checkout (./shopify.ts) or a WhatsApp order message (../checkout/whatsapp.ts).
 */
import type { CommerceProvider } from './types';
import { checkoutProviderName, commerceProviderName } from './env';
import * as content from './content';
import { shopifyCheckoutUrl } from './shopify';
import { whatsappCheckoutUrl } from '../checkout/whatsapp';
import whatsappSettings from '../../data/settings/whatsapp.json';

export const providerName = commerceProviderName();
export const checkoutProvider = checkoutProviderName();

export const commerce: CommerceProvider = {
  listProducts: content.listProducts,
  getProduct: content.getProduct,
  listCollections: content.listCollections,
  getCollection: content.getCollectionByHandle,
  async checkoutUrl(lines) {
    if (checkoutProvider === 'shopify') return shopifyCheckoutUrl(lines);
    if (checkoutProvider === 'whatsapp')
      return whatsappCheckoutUrl(lines, whatsappSettings);
    // No checkout configured: the cart UI explains how to connect one.
    return '/connect-a-backend';
  },
};

export * from './types';
