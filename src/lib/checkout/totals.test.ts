import { describe, expect, it } from 'vitest';
import type { CartLine } from '../commerce/types';
import {
  cartCurrency,
  cartSubtotal,
  cartTotals,
  cartUnits,
  lineTotal,
} from './totals';

const line = (
  variantId: string,
  amount: number,
  quantity = 1,
  currency = 'USD',
): CartLine => ({
  variantId,
  productHandle: 'p',
  title: 'T',
  variantTitle: 'V',
  price: { amount, currency },
  quantity,
});

describe('lineTotal', () => {
  it('multiplies the unit price by the quantity', () => {
    expect(lineTotal(line('a', 19, 3))).toBe(57);
    expect(lineTotal(line('a', 0.1, 3))).toBe(0.1 * 3);
    expect(lineTotal(line('a', 19, 0))).toBe(0);
  });
});

describe('cartSubtotal', () => {
  it('is 0 for an empty cart', () => {
    expect(cartSubtotal([])).toBe(0);
  });

  it('adds the line totals, quantities included', () => {
    expect(cartSubtotal([line('a', 19, 2), line('b', 5.5, 3)])).toBe(54.5);
  });

  it('adds in the order of the lines, like the old running sum', () => {
    const lines = [line('a', 0.1, 1), line('b', 0.2, 1), line('c', 0.3, 1)];
    expect(cartSubtotal(lines)).toBe(0.1 + 0.2 + 0.3);
  });
});

describe('cartUnits', () => {
  it('counts units, not lines', () => {
    expect(cartUnits([])).toBe(0);
    expect(cartUnits([line('a', 19, 2), line('b', 5, 3)])).toBe(5);
  });
});

describe('cartCurrency', () => {
  it('is the currency of the first line', () => {
    expect(cartCurrency([line('a', 1, 1, 'EUR'), line('b', 1, 1, 'USD')])).toBe(
      'EUR',
    );
  });

  it('is USD for an empty cart', () => {
    expect(cartCurrency([])).toBe('USD');
  });
});

describe('cartTotals', () => {
  it('has the count, the subtotal, the currency and the shipping status', () => {
    expect(cartTotals([line('a', 19, 2), line('b', 5.5, 3)], 30)).toEqual({
      count: 5,
      subtotal: 54.5,
      currency: 'USD',
      free: true,
      remaining: 0,
      progress: 1,
    });
  });

  it('shows what is missing below the threshold', () => {
    expect(cartTotals([line('a', 20)], 30)).toEqual({
      count: 1,
      subtotal: 20,
      currency: 'USD',
      free: false,
      remaining: 10,
      progress: 20 / 30,
    });
  });

  it('is empty and not free for an empty cart', () => {
    expect(cartTotals([], 30)).toEqual({
      count: 0,
      subtotal: 0,
      currency: 'USD',
      free: false,
      remaining: 30,
      progress: 0,
    });
  });
});
