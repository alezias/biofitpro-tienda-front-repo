import { describe, expect, it } from 'vitest';
import type { CartLine } from '../commerce/types';
import { shopifyCheckoutUrl } from './shopify-cart';

const config = { domain: 'shop.example', token: 'public-token' };
const lines: CartLine[] = [
  {
    variantId: 'gid://shopify/ProductVariant/1',
    productHandle: 'whey',
    title: 'Whey',
    variantTitle: 'Chocolate',
    price: { amount: 28, currency: 'USD' },
    quantity: 2,
  },
];

/** A fetch that answers with the given body and records the request. */
function answering(body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const doFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body));
  }) as typeof fetch;
  return { doFetch, calls };
}

describe('shopifyCheckoutUrl', () => {
  it('posts the lines to the store with the public token and returns the checkout address', async () => {
    const { doFetch, calls } = answering({
      data: {
        cartCreate: {
          cart: { checkoutUrl: 'https://shop/pay' },
          userErrors: [],
        },
      },
    });
    await expect(shopifyCheckoutUrl(lines, config, doFetch)).resolves.toBe(
      'https://shop/pay',
    );
    expect(calls[0]?.url).toBe('https://shop.example/api/2025-07/graphql.json');
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers['X-Shopify-Storefront-Access-Token']).toBe('public-token');
    const body = JSON.parse(String(calls[0]?.init.body));
    expect(body.variables.lines).toEqual([
      { merchandiseId: 'gid://shopify/ProductVariant/1', quantity: 2 },
    ]);
  });

  it('throws the first user error Shopify returns', async () => {
    const { doFetch } = answering({
      data: {
        cartCreate: {
          cart: null,
          userErrors: [{ message: 'Variant is sold out' }],
        },
      },
    });
    await expect(shopifyCheckoutUrl(lines, config, doFetch)).rejects.toThrow(
      'Variant is sold out',
    );
  });

  it('throws a fixed message when the answer has no address and no error', async () => {
    const { doFetch } = answering({ data: null });
    await expect(shopifyCheckoutUrl(lines, config, doFetch)).rejects.toThrow(
      'cartCreate failed',
    );
  });
});
