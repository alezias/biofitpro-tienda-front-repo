import { z } from 'astro/zod';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogSchemas } from '../commerce/schema';
import {
  categoryEntryData,
  fetchShopifyCollections,
  fetchShopifyProducts,
  type ShopifyCollection,
  type ShopifyProduct,
  productEntryData,
  shopifyGql,
} from './api';

afterEach(() => vi.unstubAllEnvs());

const ok = (data: unknown) => Response.json({ data }) as unknown as Response;
const fetchOf = (...responses: Response[]) => {
  const fn = vi.fn();
  for (const r of responses) fn.mockResolvedValueOnce(r);
  return fn as unknown as typeof fetch & ReturnType<typeof vi.fn>;
};
const bodyOf = (f: { mock: { calls: unknown[][] } }, call: number) => {
  const init = f.mock.calls[call]?.[1] as RequestInit;
  return JSON.parse(init.body as string);
};
const client = (f: typeof fetch) => ({
  domain: 'x.myshopify.com',
  token: 'tok',
  fetch: f,
});

const money = (amount: string) => ({ amount, currencyCode: 'USD' });
const shopifyProduct = (
  over: Partial<ShopifyProduct> = {},
): ShopifyProduct => ({
  id: 'gid://1',
  handle: 'mug',
  title: 'Mug',
  description: 'A mug',
  descriptionHtml: '<p>A mug</p>',
  tags: ['a'],
  images: { nodes: [{ url: 'https://cdn/x.jpg', altText: null }] },
  priceRange: { minVariantPrice: money('10.0') },
  compareAtPriceRange: { minVariantPrice: money('12.0') },
  variants: {
    pageInfo: { hasNextPage: false, endCursor: null },
    nodes: [
      {
        id: 'v1',
        sku: 'S1',
        title: 'Big',
        availableForSale: true,
        price: money('10.0'),
      },
      {
        id: 'v2',
        sku: null,
        title: 'Small',
        availableForSale: false,
        price: money('11.0'),
      },
    ],
  },
  collections: { nodes: [{ handle: 'kitchen' }] },
  ...over,
});

describe('shopifyGql', () => {
  it('posts the query with the token and returns data', async () => {
    const f = fetchOf(ok({ hello: 1 }));
    const data = await shopifyGql('query {}', { a: 1 }, client(f));
    expect(data).toEqual({ hello: 1 });
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://x.myshopify.com/api/2025-07/graphql.json');
    expect(
      (init.headers as Record<string, string>)[
        'X-Shopify-Storefront-Access-Token'
      ],
    ).toBe('tok');
    expect(JSON.parse(init.body as string)).toEqual({
      query: 'query {}',
      variables: { a: 1 },
    });
  });

  it('prefers an endpoint override and reads env vars when no options', async () => {
    vi.stubEnv('PUBLIC_SHOPIFY_STOREFRONT_TOKEN', 'envtok');
    vi.stubEnv('SHOPIFY_STOREFRONT_ENDPOINT', 'http://127.0.0.1:9/g');
    const f = fetchOf(ok({}));
    await shopifyGql('q', undefined, { fetch: f });
    expect(f.mock.calls[0]?.[0]).toBe('http://127.0.0.1:9/g');
  });

  it('explains the missing settings', async () => {
    vi.stubEnv('PUBLIC_SHOPIFY_DOMAIN', '');
    vi.stubEnv('PUBLIC_SHOPIFY_STOREFRONT_TOKEN', '');
    vi.stubEnv('SHOPIFY_STOREFRONT_ENDPOINT', '');
    await expect(shopifyGql('q')).rejects.toThrow(/PUBLIC_SHOPIFY_DOMAIN/);
  });

  it('throws on an HTTP error and on GraphQL errors', async () => {
    await expect(
      shopifyGql('q', {}, client(fetchOf(new Response('no', { status: 500 })))),
    ).rejects.toThrow('HTTP 500');
    await expect(
      shopifyGql(
        'q',
        {},
        client(fetchOf(Response.json({ errors: [{ message: 'bad' }] }))),
      ),
    ).rejects.toThrow('Storefront API: bad');
  });
});

describe('fetching', () => {
  const page = (nodes: unknown[], next: string | null) => ({
    pageInfo: { hasNextPage: next !== null, endCursor: next },
    nodes,
  });

  it('follows the cursor until the last page', async () => {
    const f = fetchOf(
      ok({ products: page([shopifyProduct({ handle: 'a' })], 'c1') }),
      ok({ products: page([shopifyProduct({ handle: 'b' })], null) }),
    );
    const out = await fetchShopifyProducts(client(f));
    expect(out.map((p) => p.handle)).toEqual(['a', 'b']);
    expect(bodyOf(f, 1).variables.after).toBe('c1');
    expect(f).toHaveBeenCalledTimes(2);
  });

  const variant = (
    id: string,
  ): ShopifyProduct['variants']['nodes'][number] => ({
    id,
    sku: id,
    title: id,
    availableForSale: true,
    price: money('10.0'),
  });
  const variantsOf = (
    nodes: ShopifyProduct['variants']['nodes'],
    next: string | null,
  ): ShopifyProduct['variants'] => ({
    pageInfo: { hasNextPage: next !== null, endCursor: next },
    nodes,
  });

  it('reads every page of the variants of a product, in order', async () => {
    const f = fetchOf(
      ok({
        products: page(
          [
            shopifyProduct({ variants: variantsOf([variant('v1')], 'p1') }),
            shopifyProduct({ id: 'gid://2', handle: 'cup' }),
          ],
          null,
        ),
      }),
      ok({ product: { variants: page([variant('v2')], 'p2') } }),
      ok({ product: { variants: page([variant('v3')], null) } }),
    );
    const [mug, cup] = await fetchShopifyProducts(client(f));
    expect(mug?.variants.nodes.map((v) => v.id)).toEqual(['v1', 'v2', 'v3']);
    expect(cup?.variants.nodes).toHaveLength(2);
    expect(f).toHaveBeenCalledTimes(3);
    expect(bodyOf(f, 1).variables).toMatchObject({
      id: 'gid://1',
      after: 'p1',
    });
    expect(bodyOf(f, 2).variables.after).toBe('p2');
  });

  it('stops when the product is gone before all its variants are read', async () => {
    const f = fetchOf(
      ok({
        products: page(
          [shopifyProduct({ variants: variantsOf([variant('v1')], 'p1') })],
          null,
        ),
      }),
      ok({ product: null }),
    );
    await expect(fetchShopifyProducts(client(f))).rejects.toThrow(
      '"mug" was gone',
    );
  });

  it('fetches collections the same way', async () => {
    const f = fetchOf(ok({ collections: page([{ handle: 'a' }], null) }));
    expect(await fetchShopifyCollections(client(f))).toEqual([{ handle: 'a' }]);
  });
});

describe('mapping', () => {
  it('maps a product to collection data', () => {
    const data = productEntryData(shopifyProduct(), 3) as Record<string, any>;
    expect(data.sku).toBe('S1');
    expect(data.price).toEqual({ amount: 10, currency: 'USD' });
    expect(data.compareAtPrice).toEqual({ amount: 12, currency: 'USD' });
    expect(data.images).toEqual([{ src: 'https://cdn/x.jpg', alt: 'Mug' }]);
    expect(data.variants[1]).toMatchObject({ sku: 'v2', available: false });
    expect(data.categories).toEqual(['kitchen']);
    expect(data.order).toBe(3);
  });

  it('uses the handle as SKU when no variant has one, and skips a non-sale compareAt', () => {
    const p = shopifyProduct({
      compareAtPriceRange: { minVariantPrice: money('10.0') },
      variants: {
        pageInfo: { hasNextPage: false, endCursor: null },
        nodes: [
          {
            id: 'v1',
            sku: null,
            title: 'Default',
            availableForSale: true,
            price: money('10'),
          },
        ],
      },
    });
    const data = productEntryData(p, 0) as Record<string, any>;
    expect(data.sku).toBe('mug');
    expect('compareAtPrice' in data).toBe(false);
    expect(
      'compareAtPrice' in
        productEntryData(shopifyProduct({ compareAtPriceRange: null }), 0),
    ).toBe(false);
  });

  it('maps a collection, with and without an image', () => {
    const c: ShopifyCollection = {
      id: 'c',
      handle: 'k',
      title: 'Kitchen',
      description: null,
      image: { url: 'u', altText: null },
    };
    expect(categoryEntryData(c, 1)).toEqual({
      id: 'c',
      title: 'Kitchen',
      description: '',
      image: { src: 'u', alt: 'Kitchen' },
      order: 1,
    });
    expect('image' in categoryEntryData({ ...c, image: null }, 1)).toBe(false);
  });

  it('sets none of the catalog fields, so the schema fills their defaults', () => {
    const { product } = catalogSchemas({
      imageSrc: z.string(),
      categoryRef: z.string(),
    });
    const p = product.parse(productEntryData(shopifyProduct(), 0));
    expect({
      brand: p.brand,
      size: p.size,
      servings: p.servings,
      promo: p.promo,
      benefits: p.benefits,
      includes: p.includes,
      isCombo: p.isCombo,
      variantKind: p.variantKind,
    }).toEqual({
      brand: undefined,
      size: undefined,
      servings: undefined,
      promo: undefined,
      benefits: [],
      includes: [],
      isCombo: false,
      variantKind: 'flavor',
    });
  });

  it('gives a Shopify collection the default accent and icon', () => {
    const { category } = catalogSchemas({
      imageSrc: z.string(),
      categoryRef: z.string(),
    });
    const c = category.parse(
      categoryEntryData(
        {
          id: 'c',
          handle: 'k',
          title: 'Kitchen',
          description: null,
          image: null,
        },
        1,
      ),
    );
    expect({ accent: c.accent, icon: c.icon, order: c.order }).toEqual({
      accent: 'default',
      icon: 'leaf',
      order: 1,
    });
  });
});
