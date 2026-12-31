import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CartLine } from '../commerce/types';
import { checkoutUrl, shopifyCheckoutUrl } from './checkout';

const config = { domain: 'shop.example', token: 'public-token' };

/** A cart line for one variant, built per test. */
function cartLine(variantId: string, quantity: number): CartLine {
  return {
    variantId,
    productHandle: 'whey',
    title: 'Whey',
    variantTitle: 'Chocolate',
    price: { amount: 28, currency: 'USD' },
    quantity,
  };
}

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

  it('sends a POST whose only headers are the JSON content type and the public token', async () => {
    const { doFetch, calls } = answering({
      data: {
        cartCreate: {
          cart: { checkoutUrl: 'https://shop/pay' },
          userErrors: [],
        },
      },
    });
    await shopifyCheckoutUrl(
      [cartLine('gid://shopify/ProductVariant/1', 2)],
      config,
      doFetch,
    );
    expect(calls[0]?.init.method).toBe('POST');
    expect(calls[0]?.init.headers).toEqual({
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': 'public-token',
    });
  });

  it('sends the cartCreate query and one line per cart line, in order', async () => {
    const { doFetch, calls } = answering({
      data: {
        cartCreate: {
          cart: { checkoutUrl: 'https://shop/pay' },
          userErrors: [],
        },
      },
    });
    await shopifyCheckoutUrl(
      [
        cartLine('gid://shopify/ProductVariant/1', 2),
        cartLine('gid://shopify/ProductVariant/9', 1),
      ],
      config,
      doFetch,
    );
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      query: `mutation ($lines: [CartLineInput!]!) {
  cartCreate(input: { lines: $lines }) { cart { checkoutUrl } userErrors { message } }
}`,
      variables: {
        lines: [
          { merchandiseId: 'gid://shopify/ProductVariant/1', quantity: 2 },
          { merchandiseId: 'gid://shopify/ProductVariant/9', quantity: 1 },
        ],
      },
    });
  });

  it('sends an empty line list for an empty cart', async () => {
    const { doFetch, calls } = answering({
      data: {
        cartCreate: {
          cart: { checkoutUrl: 'https://shop/pay' },
          userErrors: [],
        },
      },
    });
    await shopifyCheckoutUrl([], config, doFetch);
    expect(JSON.parse(String(calls[0]?.init.body)).variables).toEqual({
      lines: [],
    });
  });

  it('uses the global fetch when no fetch is passed', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string | URL | Request) => {
      urls.push(String(url));
      return new Response(
        JSON.stringify({
          data: { cartCreate: { cart: { checkoutUrl: 'https://shop/pay' } } },
        }),
      );
    });
    try {
      await expect(
        shopifyCheckoutUrl(
          [cartLine('gid://shopify/ProductVariant/1', 1)],
          config,
        ),
      ).resolves.toBe('https://shop/pay');
      expect(urls).toEqual(['https://shop.example/api/2025-07/graphql.json']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each<[string, unknown]>([
    ['no data at all', {}],
    ['null data', { data: null }],
    ['a null cartCreate', { data: { cartCreate: null } }],
    ['no cart and no error list', { data: { cartCreate: { cart: null } } }],
    [
      'an empty error list',
      { data: { cartCreate: { cart: null, userErrors: [] } } },
    ],
    [
      'an empty address',
      { data: { cartCreate: { cart: { checkoutUrl: '' }, userErrors: [] } } },
    ],
    [
      'an address that is not text',
      { data: { cartCreate: { cart: { checkoutUrl: 42 }, userErrors: [] } } },
    ],
    [
      'an error message that is not text',
      { data: { cartCreate: { cart: null, userErrors: [{ message: 42 }] } } },
    ],
    [
      'an error without a message',
      { data: { cartCreate: { cart: null, userErrors: [{}] } } },
    ],
  ])('throws the fixed message for %s', async (_label, body) => {
    const { doFetch } = answering(body);
    await expect(shopifyCheckoutUrl(lines, config, doFetch)).rejects.toThrow(
      new Error('cartCreate failed'),
    );
  });

  it('throws the first of several user errors', async () => {
    const { doFetch } = answering({
      data: {
        cartCreate: {
          cart: null,
          userErrors: [
            { message: 'First problem' },
            { message: 'Second problem' },
          ],
        },
      },
    });
    await expect(shopifyCheckoutUrl(lines, config, doFetch)).rejects.toThrow(
      new Error('First problem'),
    );
  });
});

describe('checkoutUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("asks the build's store with the real fetch", async () => {
    vi.stubEnv('PUBLIC_SHOPIFY_DOMAIN', config.domain);
    vi.stubEnv('PUBLIC_SHOPIFY_STOREFRONT_TOKEN', config.token);
    const { doFetch, calls } = answering({
      data: { cartCreate: { cart: { checkoutUrl: 'https://shop/pay' } } },
    });
    vi.stubGlobal('fetch', doFetch);
    await expect(checkoutUrl(lines)).resolves.toBe('https://shop/pay');
    expect(calls.map((c) => c.url)).toEqual([
      'https://shop.example/api/2025-07/graphql.json',
    ]);
  });
});
