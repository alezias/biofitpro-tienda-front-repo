// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addLine,
  cartCount,
  cartLines,
  cartTotal,
  clearCart,
  forgetExpiredOrder,
  freshLastOrder,
  LAST_ORDER_TTL_MS,
  lastOrder,
  parseLastOrder,
  placeOrder,
  restoreLastOrder,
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

const HOUR = 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
const STORAGE_KEY = 'biofitpro-last-order';

describe('last order', () => {
  beforeEach(() => {
    clearCart();
    lastOrder.set(null);
  });

  it('lasts 24 hours', () => {
    expect(LAST_ORDER_TTL_MS).toBe(24 * HOUR);
  });

  it('saves the order and empties the cart', () => {
    addLine(line('a', 10, 2));
    addLine(line('b', 5));
    placeOrder(cartLines.get(), 'BF-1219-K7QX', NOW);
    expect(cartLines.get()).toEqual([]);
    expect(cartCount()).toBe(0);
    expect(lastOrder.get()).toEqual({
      ref: 'BF-1219-K7QX',
      lines: [line('a', 10, 2), line('b', 5)],
      createdAt: NOW,
    });
  });

  it('keeps the order in localStorage, next to the cart, and the cart key empty', () => {
    addLine(line('a', 10));
    placeOrder(cartLines.get(), 'BF-0101-AAAA', NOW);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual({
      ref: 'BF-0101-AAAA',
      lines: [line('a', 10)],
      createdAt: NOW,
    });
    expect(
      JSON.parse(localStorage.getItem('biofitpro-cart') ?? 'null'),
    ).toEqual([]);
  });

  it('saves a copy of the lines, so later cart edits cannot change the order', () => {
    addLine(line('a', 10));
    const lines = cartLines.get();
    placeOrder(lines, 'BF-0101-AAAA', NOW);
    const saved = lastOrder.get()?.lines[0];
    expect(saved).toEqual(line('a', 10));
    expect(saved).not.toBe(lines[0]);
  });

  it('stamps the order with the current time when none is given', () => {
    addLine(line('a', 10));
    const before = Date.now();
    placeOrder(cartLines.get(), 'BF-0101-AAAA');
    const stamp = lastOrder.get()?.createdAt ?? 0;
    expect(stamp).toBeGreaterThanOrEqual(before);
    expect(stamp).toBeLessThanOrEqual(Date.now());
  });

  it('puts the lines back into an empty cart and forgets the order', () => {
    placeOrder([line('a', 10, 2), line('b', 5)], 'BF-0101-AAAA', NOW);
    restoreLastOrder(NOW + HOUR);
    expect(cartLines.get()).toEqual([line('a', 10, 2), line('b', 5)]);
    expect(lastOrder.get()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('null');
  });

  it('adds the lines to a cart that is not empty, merging the same variant', () => {
    placeOrder([line('a', 10, 2), line('b', 5)], 'BF-0101-AAAA', NOW);
    addLine(line('a', 10, 1));
    addLine(line('c', 7));
    restoreLastOrder(NOW + HOUR);
    expect(cartLines.get()).toEqual([
      line('a', 10, 3),
      line('c', 7),
      line('b', 5),
    ]);
    expect(lastOrder.get()).toBeNull();
  });

  it('restores lines that do not alias the saved order', () => {
    placeOrder([line('a', 10, 2)], 'BF-0101-AAAA', NOW);
    const saved = lastOrder.get()?.lines[0];
    restoreLastOrder(NOW);
    addLine(line('a', 10, 5));
    expect(saved?.quantity).toBe(2);
  });

  it('keeps the order fresh through exactly 24 hours and drops it one millisecond later', () => {
    placeOrder([line('a', 10)], 'BF-0101-AAAA', NOW);
    expect(freshLastOrder(NOW)?.ref).toBe('BF-0101-AAAA');
    expect(freshLastOrder(NOW + 24 * HOUR - 1)?.ref).toBe('BF-0101-AAAA');
    expect(freshLastOrder(NOW + 24 * HOUR)?.ref).toBe('BF-0101-AAAA');
    expect(freshLastOrder(NOW + 24 * HOUR + 1)).toBeUndefined();
  });

  it('reads the order with the current time when none is given', () => {
    placeOrder([line('a', 10)], 'BF-0101-AAAA', Date.now());
    expect(freshLastOrder()?.ref).toBe('BF-0101-AAAA');
    lastOrder.set({
      ref: 'BF-0101-OLD2',
      lines: [line('a', 10)],
      createdAt: Date.now() - 25 * HOUR,
    });
    expect(freshLastOrder()).toBeUndefined();
  });

  it('has no fresh order when none was saved', () => {
    expect(freshLastOrder(NOW)).toBeUndefined();
  });

  it('forgets an expired order without restoring it', () => {
    addLine(line('z', 1));
    lastOrder.set({
      ref: 'BF-0101-AAAA',
      lines: [line('a', 10)],
      createdAt: NOW,
    });
    restoreLastOrder(NOW + 24 * HOUR + 1);
    expect(cartLines.get()).toEqual([line('z', 1)]);
    expect(lastOrder.get()).toBeNull();
  });

  it('restores nothing, and changes nothing, when there is no order', () => {
    addLine(line('z', 1));
    restoreLastOrder(NOW);
    expect(cartLines.get()).toEqual([line('z', 1)]);
  });

  it('removes a stored order that expired and keeps a fresh one', () => {
    lastOrder.set({ ref: 'BF-0101-AAAA', lines: [], createdAt: NOW });
    forgetExpiredOrder(NOW + 24 * HOUR);
    expect(lastOrder.get()?.ref).toBe('BF-0101-AAAA');
    forgetExpiredOrder(NOW + 24 * HOUR + 1);
    expect(lastOrder.get()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('null');
  });

  it('does nothing about an expired order when none is saved', () => {
    forgetExpiredOrder(NOW);
    expect(lastOrder.get()).toBeNull();
  });

  it('forgets an expired order with the current time when none is given', () => {
    lastOrder.set({
      ref: 'BF-0101-AAAA',
      lines: [],
      createdAt: Date.now() - 25 * HOUR,
    });
    forgetExpiredOrder();
    expect(lastOrder.get()).toBeNull();
  });
});

describe('parseLastOrder', () => {
  const valid = () => ({
    ref: 'BF-0101-AAAA',
    lines: [line('a', 10)],
    createdAt: NOW,
  });
  const parse = (value: unknown) => parseLastOrder(JSON.stringify(value));

  it('reads a well-formed order', () => {
    expect(parse(valid())).toEqual(valid());
  });

  it('reads an order with no lines', () => {
    expect(parse({ ...valid(), lines: [] })).toEqual({ ...valid(), lines: [] });
  });

  it('refuses text that is not JSON', () => {
    expect(parseLastOrder('{not json')).toBeNull();
    expect(parseLastOrder('')).toBeNull();
  });

  it.each([
    ['null', null],
    ['a number', 7],
    ['a string', 'BF-0101-AAAA'],
    ['a list', [valid()]],
  ])('refuses %s', (_name, value) => {
    expect(parse(value)).toBeNull();
  });

  it.each([
    ['ref', 'ref', 5],
    ['ref missing', 'ref', undefined],
    ['createdAt', 'createdAt', '1800000000000'],
    ['createdAt missing', 'createdAt', undefined],
    ['lines', 'lines', 'a'],
    ['lines missing', 'lines', undefined],
    ['lines as an object', 'lines', {}],
  ])('refuses a wrong %s', (_name, key, value) => {
    expect(parse({ ...valid(), [key]: value })).toBeNull();
  });

  it.each([
    ['variantId', 7],
    ['productHandle', 7],
    ['title', 7],
    ['variantTitle', 7],
    ['quantity', '2'],
    ['price', null],
    ['price', 'USD'],
    ['price', { amount: '10', currency: 'USD' }],
    ['price', { amount: 10, currency: 5 }],
  ])('refuses a line whose %s is %j', (key, value) => {
    const bad = { ...line('a', 10), [key]: value };
    expect(parse({ ...valid(), lines: [line('b', 5), bad] })).toBeNull();
  });

  it.each(['variantId', 'productHandle', 'title', 'variantTitle', 'quantity'])(
    'refuses a line without %s',
    (key) => {
      const bad: Record<string, unknown> = { ...line('a', 10) };
      delete bad[key];
      expect(parse({ ...valid(), lines: [bad] })).toBeNull();
    },
  );

  it('refuses a line that is not an object', () => {
    expect(parse({ ...valid(), lines: [null] })).toBeNull();
    expect(parse({ ...valid(), lines: ['a'] })).toBeNull();
    expect(parse({ ...valid(), lines: [[]] })).toBeNull();
  });

  it('loads a saved order when the page starts', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(valid()));
    vi.resetModules();
    const fresh = await import('./cart');
    expect(fresh.lastOrder.get()).toEqual(valid());
  });

  it('starts with no order when the stored text is damaged', async () => {
    localStorage.setItem(STORAGE_KEY, '{"ref": 7}');
    vi.resetModules();
    const fresh = await import('./cart');
    expect(fresh.lastOrder.get()).toBeNull();
  });
});
