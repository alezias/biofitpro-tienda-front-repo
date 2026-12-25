import type { APIContext } from 'astro';
import { describe, expect, it, vi } from 'vitest';
import { GET } from '../pages/cart-prices.json';

vi.mock('./commerce', () => ({
  commerce: {
    listProducts: async () => [
      {
        id: 'p1',
        title: 'Whey',
        images: [],
        variants: [
          {
            id: 'v1',
            sku: 'SKU-1',
            title: 'Oreo',
            price: { amount: 20, currency: 'USD' },
            available: true,
          },
        ],
      },
    ],
  },
}));

describe('cart-prices.json', () => {
  it('serves the price list of the catalog as JSON', async () => {
    const response = await GET({} as APIContext);
    expect(response.headers.get('Content-Type')).toBe(
      'application/json; charset=utf-8',
    );
    expect(await response.json()).toEqual({
      variants: {
        v1: {
          price: { amount: 20, currency: 'USD' },
          available: true,
          title: 'Whey',
          variantTitle: 'Oreo',
          sku: 'SKU-1',
        },
      },
    });
  });
});
