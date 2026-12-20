import { describe, expect, it } from 'vitest';
import type { CartLine } from '../commerce/types';
import { itemsData } from './items';

function makeLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    variantId: 'gid://variant/1',
    sku: 'BFP-001',
    productHandle: 'proteina',
    title: 'Proteína',
    variantTitle: 'Vainilla',
    price: { amount: 10, currency: 'USD' },
    quantity: 2,
    ...overrides,
  };
}

describe('itemsData', () => {
  it('describes a line by its SKU, name, variant, unit price and quantity', () => {
    expect(itemsData([makeLine()])).toEqual({
      items: [
        {
          id: 'BFP-001',
          name: 'Proteína',
          variant: 'Vainilla',
          price: 10,
          quantity: 2,
        },
      ],
      value: 20,
      currency: 'USD',
    });
  });

  it('uses the variant id for a line saved before SKUs existed', () => {
    const { sku: _sku, ...old } = makeLine();
    expect(itemsData([old]).items[0]?.id).toBe('gid://variant/1');
  });

  it.each(['', 'Default', 'Default Title', ' default '])(
    'leaves the variant out for the default variant %j',
    (variantTitle) => {
      const [item] = itemsData([makeLine({ variantTitle })]).items;
      expect(item).toEqual({
        id: 'BFP-001',
        name: 'Proteína',
        price: 10,
        quantity: 2,
      });
      expect('variant' in (item ?? {})).toBe(false);
    },
  );

  it('sums every line in dollars, rounded to cents', () => {
    const data = itemsData([
      makeLine({ price: { amount: 0.1, currency: 'USD' }, quantity: 3 }),
      makeLine({
        variantId: 'v2',
        price: { amount: 19.99, currency: 'USD' },
        quantity: 1,
      }),
    ]);
    expect(data.value).toBe(20.29);
  });

  it('gives no items and a value of 0 for no lines', () => {
    expect(itemsData([])).toEqual({ items: [], value: 0, currency: 'USD' });
  });
});
