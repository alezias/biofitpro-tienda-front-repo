import { describe, expect, it, vi } from 'vitest';
import { loadShopifyEntries, shopifyLoader } from './loader';

const ok = (data: unknown) => Response.json({ data }) as unknown as Response;
const page = (nodes: unknown[]) => ({
  pageInfo: { hasNextPage: false, endCursor: null },
  nodes,
});

const context = () => {
  const set = vi.fn();
  const clear = vi.fn();
  const info = vi.fn();
  return {
    set,
    clear,
    info,
    ctx: {
      store: { set, clear },
      parseData: vi.fn(async ({ data }: { data: unknown }) => data),
      generateDigest: vi.fn(() => 'digest'),
      logger: { info },
    } as never,
  };
};

const base = { domain: 'x.myshopify.com', token: 't' };

describe('loadShopifyEntries', () => {
  it('stores each product under its handle', async () => {
    const f = vi.fn().mockResolvedValue(
      ok({
        products: page([
          {
            id: 'g1',
            handle: 'mug',
            title: 'Mug',
            description: '',
            descriptionHtml: '',
            tags: [],
            images: { nodes: [] },
            priceRange: {
              minVariantPrice: { amount: '1', currencyCode: 'USD' },
            },
            compareAtPriceRange: null,
            variants: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
            collections: { nodes: [] },
          },
        ]),
      }),
    );
    const { ctx, set, clear, info } = context();
    await loadShopifyEntries('products', ctx, { ...base, fetch: f });
    expect(clear).toHaveBeenCalled();
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'mug', digest: 'digest' }),
    );
    expect(info).toHaveBeenCalledWith('Loaded 1 products from Shopify');
  });

  it('stores each collection under its handle', async () => {
    const f = vi.fn().mockResolvedValue(
      ok({
        collections: page([
          {
            id: 'c1',
            handle: 'kitchen',
            title: 'Kitchen',
            description: 'd',
            image: null,
          },
        ]),
      }),
    );
    const { ctx, set } = context();
    await loadShopifyEntries('categories', ctx, { ...base, fetch: f });
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'kitchen' }),
    );
  });
});

describe('shopifyLoader', () => {
  it('is a named loader that loads through loadShopifyEntries', async () => {
    const f = vi.fn().mockResolvedValue(ok({ collections: page([]) }));
    const loader = shopifyLoader('categories', { ...base, fetch: f });
    expect(loader.name).toBe('shopify-categories');
    const { ctx, clear } = context();
    await (loader as { load: (c: never) => Promise<void> }).load(ctx);
    expect(clear).toHaveBeenCalled();
  });
});
