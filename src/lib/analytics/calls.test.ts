// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CartLine } from '../commerce/types';
import { trackOrderSent, trackPageView } from './calls';

function makeLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    variantId: 'gid://shopify/ProductVariant/1',
    sku: 'BFP-001',
    productHandle: 'proteina',
    title: 'Proteína',
    variantTitle: 'Vainilla',
    price: { amount: 10, currency: 'USD' },
    quantity: 2,
    ...overrides,
  };
}

afterEach(() => {
  document.title = '';
  document.body.removeAttribute('data-analytics');
  window.history.replaceState(null, '', '/');
});

describe('trackPageView', () => {
  it('sends one page_view with the path and the title', () => {
    const send = vi.fn();
    trackPageView(
      { pathname: '/tienda/proteinas' },
      { title: 'Proteínas' },
      send,
    );
    expect(send.mock.calls).toEqual([
      ['page_view', { path: '/tienda/proteinas', title: 'Proteínas' }],
    ]);
  });

  it('reads the path without the query string, and the title, of the real page', () => {
    window.history.replaceState(null, '', '/buscar?q=whey#top');
    document.title = 'Buscar';
    const send = vi.fn();
    trackPageView(undefined, undefined, send);
    expect(send.mock.calls).toEqual([
      ['page_view', { path: '/buscar', title: 'Buscar' }],
    ]);
  });

  it('uses the page layer by default, which does nothing while it is off', () => {
    expect(() => trackPageView()).not.toThrow();
  });
});

describe('trackOrderSent', () => {
  it('sends one order_sent with the items, the total and the currency of the lines', () => {
    const send = vi.fn();
    trackOrderSent(
      [
        makeLine(),
        makeLine({
          variantId: 'gid://shopify/ProductVariant/2',
          sku: undefined,
          productHandle: 'creatina',
          title: 'Creatina',
          variantTitle: 'Default Title',
          price: { amount: 5.5, currency: 'USD' },
          quantity: 1,
        }),
      ],
      send,
    );
    expect(send.mock.calls).toEqual([
      [
        'order_sent',
        {
          items: [
            {
              id: 'BFP-001',
              name: 'Proteína',
              variant: 'Vainilla',
              price: 10,
              quantity: 2,
            },
            {
              id: 'gid://shopify/ProductVariant/2',
              name: 'Creatina',
              price: 5.5,
              quantity: 1,
            },
          ],
          value: 25.5,
          currency: 'USD',
        },
      ],
    ]);
  });

  it('uses the page layer by default, which does nothing while it is off', () => {
    expect(() => trackOrderSent([makeLine()])).not.toThrow();
  });
});
