// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addLine,
  cartCount,
  cartLines,
  cartTotal,
  clearCart,
  setQuantity,
} from './cart';
import type { CartLine } from './commerce/types';

const line = (variantId: string, price: number, quantity = 1): CartLine => ({
  variantId,
  productHandle: 'p',
  title: 'T',
  variantTitle: 'V',
  price: { amount: price, currency: 'USD' },
  quantity,
});

describe('cart', () => {
  beforeEach(() => clearCart());

  it('adds lines and merges the same variant', () => {
    addLine(line('a', 10));
    addLine(line('a', 10, 2));
    addLine(line('b', 5));
    expect(cartLines.get()).toHaveLength(2);
    expect(cartCount()).toBe(4);
    expect(cartTotal()).toBe(35);
  });

  it('sets a quantity and drops a line set to zero', () => {
    addLine(line('a', 10));
    addLine(line('b', 5));
    setQuantity('a', 3);
    expect(cartCount()).toBe(4);
    setQuantity('b', 0);
    expect(cartLines.get().map((l) => l.variantId)).toEqual(['a']);
  });

  it('clears', () => {
    addLine(line('a', 10));
    clearCart();
    expect(cartCount()).toBe(0);
  });

  it('keeps the lines in localStorage under the biofitpro-cart key', () => {
    addLine(line('a', 10));
    expect(
      JSON.parse(localStorage.getItem('biofitpro-cart') ?? 'null'),
    ).toEqual([line('a', 10)]);
  });
});
