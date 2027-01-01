/**
 * The checkouts on a provider's own site: the one place that registers them for the browser. Each
 * one's code is fetched only by a page that names it. How to remove one or add another:
 * docs/catalog-sources.md.
 */
import type { CartLine } from '../commerce/types';

/** Makes an order of the lines at the provider and gives the address to pay it at. */
export type CheckoutUrl = (lines: CartLine[]) => Promise<string>;

/** By the name the page gives (CHECKOUT_PROVIDER). */
export const HOSTED_CHECKOUTS = new Map<string, () => Promise<CheckoutUrl>>([
  ['shopify', async () => (await import('../shopify/checkout')).checkoutUrl],
]);
