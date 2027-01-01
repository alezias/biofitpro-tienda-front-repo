/**
 * The Shopify checkout of the cart drawer: creates a Storefront cart with the lines and returns its
 * checkout address. The storefront token is public (it reaches the browser with the page), and the
 * fetch is a parameter so a test can answer for Shopify. It runs in the browser; it is registered in
 * ../ui/hosted-checkouts.ts.
 */
import type { CartLine } from '../commerce/types';
import { shopifyBrowserEnv } from './env';

export interface ShopifyCartConfig {
  domain: string;
  token: string;
}

/** The part of the cartCreate answer this module reads. */
interface CartCreateAnswer {
  data?: {
    cartCreate?: {
      cart?: { checkoutUrl?: unknown } | null;
      userErrors?: { message?: unknown }[];
    } | null;
  };
}

const CART_CREATE = `mutation ($lines: [CartLineInput!]!) {
  cartCreate(input: { lines: $lines }) { cart { checkoutUrl } userErrors { message } }
}`;

/** The checkout address of a new Shopify cart with the lines. Throws Shopify's message when it refuses. */
export async function shopifyCheckoutUrl(
  lines: CartLine[],
  config: ShopifyCartConfig,
  doFetch: typeof fetch = fetch,
): Promise<string> {
  const res = await doFetch(
    `https://${config.domain}/api/2025-07/graphql.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': config.token,
      },
      body: JSON.stringify({
        query: CART_CREATE,
        variables: {
          lines: lines.map((l) => ({
            merchandiseId: l.variantId,
            quantity: l.quantity,
          })),
        },
      }),
    },
  );
  const answer = (await res.json()) as CartCreateAnswer;
  const result = answer.data?.cartCreate;
  const url = result?.cart?.checkoutUrl;
  if (typeof url === 'string' && url !== '') return url;
  const message = result?.userErrors?.[0]?.message;
  throw new Error(typeof message === 'string' ? message : 'cartCreate failed');
}

/** The checkout of the store the build was made for. */
export function checkoutUrl(lines: CartLine[]): Promise<string> {
  return shopifyCheckoutUrl(lines, shopifyBrowserEnv());
}
