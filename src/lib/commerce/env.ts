/**
 * Environment access that works in every place this code runs:
 * - Astro/Vite (pages, content.config.ts): `.env` values arrive on `import.meta.env`.
 * - Plain Node (CLI env vars, or a tool that bundles content.config.ts on its own,
 *   such as a CMS reading the schemas): `import.meta.env` is undefined there, so
 *   every read is optional and `process.env` is checked as well.
 * Keys are written out literally so Vite can inline them.
 */

export type ProviderName = 'content' | 'shopify';

type Env = Record<string, string | undefined>;

function processEnv(): Env {
  // Through globalThis: the template has no Node type definitions, and browsers have no process.
  return (globalThis as { process?: { env: Env } }).process?.env ?? {};
}

export function commerceProviderName(): ProviderName {
  const raw =
    processEnv().COMMERCE_PROVIDER ||
    import.meta.env?.COMMERCE_PROVIDER ||
    'content';
  // `mock` was the name of the bundled catalog before it moved into content collections.
  return raw === 'shopify' ? 'shopify' : 'content';
}

export type CheckoutProviderName = 'shopify' | 'whatsapp' | 'none';

/**
 * CHECKOUT_PROVIDER picks how the cart is turned into an order:
 *   shopify   Shopify's hosted checkout (needs COMMERCE_PROVIDER=shopify: cart lines hold Shopify variant ids)
 *   whatsapp  a wa.me link with the order prefilled (src/content/settings/whatsapp.yaml)
 *   none      no checkout: the cart says that checkout is not available
 * Unset: shopify with the Shopify catalog, whatsapp otherwise (this store orders by WhatsApp).
 */
export function checkoutProviderName(): CheckoutProviderName {
  const raw =
    processEnv().CHECKOUT_PROVIDER || import.meta.env?.CHECKOUT_PROVIDER || '';
  const commerce = commerceProviderName();
  if (raw === 'whatsapp' || raw === 'none') return raw;
  if (raw === 'shopify') {
    if (commerce !== 'shopify') {
      throw new Error(
        'CHECKOUT_PROVIDER=shopify needs COMMERCE_PROVIDER=shopify: Shopify checkout only knows Shopify variant ids.',
      );
    }
    return 'shopify';
  }
  if (raw)
    throw new Error(
      `Unknown CHECKOUT_PROVIDER "${raw}": use shopify, whatsapp or none.`,
    );
  return commerce === 'shopify' ? 'shopify' : 'whatsapp';
}

export function shopifyEnv(): {
  domain: string;
  token: string;
  endpoint?: string;
} {
  const domain =
    processEnv().PUBLIC_SHOPIFY_DOMAIN ||
    import.meta.env?.PUBLIC_SHOPIFY_DOMAIN ||
    '';
  const token =
    processEnv().PUBLIC_SHOPIFY_STOREFRONT_TOKEN ||
    import.meta.env?.PUBLIC_SHOPIFY_STOREFRONT_TOKEN ||
    '';
  // Full GraphQL URL override, for tests against a local fixture server or a proxy.
  const endpoint =
    processEnv().SHOPIFY_STOREFRONT_ENDPOINT ||
    import.meta.env?.SHOPIFY_STOREFRONT_ENDPOINT ||
    undefined;
  return { domain, token, endpoint };
}
