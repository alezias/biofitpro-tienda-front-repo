// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addLine,
  cartLines,
  clearCart,
  emptyCart,
  forgetExpiredOrders,
  freshOrderByRef,
  freshOrders,
  isFreshOrder,
  LAST_ORDER_TTL_MS,
  type LastOrder,
  lastOrders,
  MAX_SAVED_ORDERS,
  migrateLegacyOrder,
  ORDER_FUTURE_SKEW_MS,
  parseLastOrder,
  parseLastOrders,
  placeOrder,
  removeLine,
  restoreLastOrder,
  saveOrder,
  setQuantity,
  undoRemoval,
} from './cart';
import { cartSubtotal, cartUnits } from './checkout/totals';
import type { CartLine } from './commerce/types';
import { LEGACY_ORDER_KEY } from './store-names';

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
    expect(cartUnits(cartLines.get())).toBe(4);
    expect(cartSubtotal(cartLines.get())).toBe(35);
  });

  it('sets a quantity and drops a line set to zero', () => {
    addLine(line('a', 10));
    addLine(line('b', 5));
    setQuantity('a', 3);
    expect(cartUnits(cartLines.get())).toBe(4);
    setQuantity('b', 0);
    expect(cartLines.get().map((l) => l.variantId)).toEqual(['a']);
  });

  it('clears', () => {
    addLine(line('a', 10));
    clearCart();
    expect(cartUnits(cartLines.get())).toBe(0);
  });

  it('keeps the lines in localStorage under the biofitpro-cart key', () => {
    addLine(line('a', 10));
    expect(
      JSON.parse(localStorage.getItem('biofitpro-cart') ?? 'null'),
    ).toEqual([line('a', 10)]);
  });
});

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const NOW = 1_800_000_000_000;
const STORAGE_KEY = 'biofitpro-orders';

const order = (ref: string, createdAt: number = NOW): LastOrder => ({
  ref,
  lines: [line('a', 10)],
  createdAt,
});
const storedRefs = (): string[] =>
  (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as LastOrder[]).map(
    (o) => o.ref,
  );

describe('saved orders', () => {
  beforeEach(() => {
    clearCart();
    lastOrders.set([]);
  });

  it('keeps each order 24 hours, accepts a clock up to 5 minutes behind, and holds four', () => {
    expect(LAST_ORDER_TTL_MS).toBe(24 * HOUR);
    expect(ORDER_FUTURE_SKEW_MS).toBe(5 * MINUTE);
    expect(MAX_SAVED_ORDERS).toBe(4);
  });

  it('saves the order and empties the cart', () => {
    addLine(line('a', 10, 2));
    addLine(line('b', 5));
    placeOrder(cartLines.get(), 'BF-1219-K7QX', NOW);
    expect(cartLines.get()).toEqual([]);
    expect(cartUnits(cartLines.get())).toBe(0);
    expect(lastOrders.get()).toEqual([
      {
        ref: 'BF-1219-K7QX',
        lines: [line('a', 10, 2), line('b', 5)],
        createdAt: NOW,
      },
    ]);
  });

  it('keeps the orders in localStorage under biofitpro-orders, next to the cart, and the cart key empty', () => {
    addLine(line('a', 10));
    placeOrder(cartLines.get(), 'BF-0101-AAAA', NOW);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual([
      { ref: 'BF-0101-AAAA', lines: [line('a', 10)], createdAt: NOW },
    ]);
    expect(
      JSON.parse(localStorage.getItem('biofitpro-cart') ?? 'null'),
    ).toEqual([]);
  });

  it('saves a copy of the lines, so later cart edits cannot change the order', () => {
    addLine(line('a', 10));
    const lines = cartLines.get();
    placeOrder(lines, 'BF-0101-AAAA', NOW);
    const saved = lastOrders.get()[0]?.lines[0];
    expect(saved).toEqual(line('a', 10));
    expect(saved).not.toBe(lines[0]);
  });

  it('stamps the order with the current time when none is given', () => {
    addLine(line('a', 10));
    const before = Date.now();
    placeOrder(cartLines.get(), 'BF-0101-AAAA');
    const stamp = lastOrders.get()[0]?.createdAt ?? 0;
    expect(stamp).toBeGreaterThanOrEqual(before);
    expect(stamp).toBeLessThanOrEqual(Date.now());
  });

  it('puts the newest order first and keeps only the newest four', () => {
    placeOrder([line('a', 1)], 'R1', NOW);
    placeOrder([line('a', 1)], 'R2', NOW + MINUTE);
    placeOrder([line('a', 1)], 'R3', NOW + 2 * MINUTE);
    placeOrder([line('a', 1)], 'R4', NOW + 3 * MINUTE);
    expect(lastOrders.get().map((o) => o.ref)).toEqual([
      'R4',
      'R3',
      'R2',
      'R1',
    ]);
    placeOrder([line('a', 1)], 'R5', NOW + 4 * MINUTE);
    expect(lastOrders.get().map((o) => o.ref)).toEqual([
      'R5',
      'R4',
      'R3',
      'R2',
    ]);
    expect(storedRefs()).toEqual(['R5', 'R4', 'R3', 'R2']);
  });

  it('replaces a duplicate reference in a full list without pushing the oldest out', () => {
    for (const [i, ref] of ['R1', 'R2', 'R3', 'R4'].entries()) {
      placeOrder([line('a', 1)], ref, NOW + i * MINUTE);
    }
    placeOrder([line('b', 2)], 'R2', NOW + 4 * MINUTE);
    expect(lastOrders.get().map((o) => o.ref)).toEqual([
      'R2',
      'R4',
      'R3',
      'R1',
    ]);
    expect(lastOrders.get()[0]?.lines).toEqual([line('b', 2)]);
  });

  it('still reads a list of three saved before the cap was raised, and adds a fourth', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(['R1', 'R2', 'R3'].map((ref) => order(ref, NOW))),
    );
    vi.resetModules();
    const fresh = await import('./cart');
    expect(fresh.lastOrders.get().map((o) => o.ref)).toEqual([
      'R1',
      'R2',
      'R3',
    ]);
    fresh.placeOrder([line('a', 1)], 'R4', NOW + MINUTE);
    expect(fresh.lastOrders.get().map((o) => o.ref)).toEqual([
      'R4',
      'R1',
      'R2',
      'R3',
    ]);
  });

  it('replaces an older order that has the same reference, without using a slot twice', () => {
    placeOrder([line('a', 1)], 'R1', NOW);
    placeOrder([line('a', 1)], 'R2', NOW + MINUTE);
    placeOrder([line('b', 2)], 'R1', NOW + 2 * MINUTE);
    expect(lastOrders.get()).toEqual([
      { ref: 'R1', lines: [line('b', 2)], createdAt: NOW + 2 * MINUTE },
      { ref: 'R2', lines: [line('a', 1)], createdAt: NOW + MINUTE },
    ]);
  });

  it('drops stale orders when it saves a new one', () => {
    placeOrder([line('a', 1)], 'OLD', NOW);
    placeOrder([line('a', 1)], 'NEW', NOW + 24 * HOUR + 1);
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['NEW']);
  });

  it('keeps an order that is exactly 24 hours old when it saves a new one', () => {
    placeOrder([line('a', 1)], 'EDGE', NOW);
    placeOrder([line('a', 1)], 'NEW', NOW + 24 * HOUR);
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['NEW', 'EDGE']);
  });

  describe('freshness', () => {
    it('is fresh through exactly 24 hours and stale one millisecond later', () => {
      const o = order('R1');
      expect(isFreshOrder(o, NOW)).toBe(true);
      expect(isFreshOrder(o, NOW + 24 * HOUR - 1)).toBe(true);
      expect(isFreshOrder(o, NOW + 24 * HOUR)).toBe(true);
      expect(isFreshOrder(o, NOW + 24 * HOUR + 1)).toBe(false);
    });

    it('accepts a createdAt up to 5 minutes ahead of the clock, and refuses one millisecond more', () => {
      const ahead = (ms: number) => order('R1', NOW + ms);
      expect(isFreshOrder(ahead(MINUTE), NOW)).toBe(true);
      expect(isFreshOrder(ahead(5 * MINUTE - 1), NOW)).toBe(true);
      expect(isFreshOrder(ahead(5 * MINUTE), NOW)).toBe(true);
      expect(isFreshOrder(ahead(5 * MINUTE + 1), NOW)).toBe(false);
      expect(isFreshOrder(ahead(HOUR), NOW)).toBe(false);
    });

    it('judges every order on its own', () => {
      lastOrders.set([
        order('NEW', NOW),
        order('MID', NOW - 23 * HOUR),
        order('OLD', NOW - 24 * HOUR - 1),
        order('FUTURE', NOW + HOUR),
      ]);
      expect(freshOrders(NOW).map((o) => o.ref)).toEqual(['NEW', 'MID']);
      expect(freshOrders(NOW + HOUR).map((o) => o.ref)).toEqual([
        'NEW',
        'MID',
        'FUTURE',
      ]);
    });

    it('reads with the current time when none is given', () => {
      lastOrders.set([
        order('NOW', Date.now()),
        order('OLD', Date.now() - 25 * HOUR),
      ]);
      expect(freshOrders().map((o) => o.ref)).toEqual(['NOW']);
    });

    it('has no fresh order when none was saved', () => {
      expect(freshOrders(NOW)).toEqual([]);
    });

    it('finds a fresh order by its reference, and nothing for a stale or unknown one', () => {
      lastOrders.set([order('R1', NOW), order('R2', NOW - 25 * HOUR)]);
      expect(freshOrderByRef('R1', NOW)?.ref).toBe('R1');
      expect(freshOrderByRef('R2', NOW)).toBeUndefined();
      expect(freshOrderByRef('R3', NOW)).toBeUndefined();
    });

    it('finds an order by reference with the current time when none is given', () => {
      lastOrders.set([order('R1', Date.now())]);
      expect(freshOrderByRef('R1')?.ref).toBe('R1');
    });
  });

  describe('the cap of four', () => {
    const stale = (ref: string) => order(ref, NOW - 25 * HOUR);

    it('shows no more than four fresh orders, from the front of the list', () => {
      lastOrders.set([
        order('R1'),
        order('R2'),
        order('R3'),
        order('R4'),
        order('R5'),
      ]);
      expect(freshOrders(NOW).map((o) => o.ref)).toEqual([
        'R1',
        'R2',
        'R3',
        'R4',
      ]);
    });

    it('counts the cap after the bad entries of a stored list are dropped', () => {
      lastOrders.set(
        parseLastOrders(
          JSON.stringify([
            {},
            order('R1'),
            order('R2'),
            order('R3'),
            order('R4'),
            order('R5'),
          ]),
        ),
      );
      expect(freshOrders(NOW).map((o) => o.ref)).toEqual([
        'R1',
        'R2',
        'R3',
        'R4',
      ]);
    });

    it('does not let four stale orders in front of a fresh one hide it', () => {
      lastOrders.set(
        parseLastOrders(
          JSON.stringify([
            stale('OLD1'),
            stale('OLD2'),
            stale('OLD3'),
            stale('OLD4'),
            order('NEW'),
          ]),
        ),
      );
      expect(freshOrders(NOW).map((o) => o.ref)).toEqual(['NEW']);
    });

    it('shows a fresh order that comes after four stale ones when the page loads', async () => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([
          stale('OLD1'),
          stale('OLD2'),
          stale('OLD3'),
          stale('OLD4'),
          order('NEW'),
        ]),
      );
      vi.resetModules();
      const fresh = await import('./cart');
      expect(fresh.freshOrders(NOW).map((o) => o.ref)).toEqual(['NEW']);
    });

    it('loads an older list of three orders whole', () => {
      lastOrders.set(
        parseLastOrders(
          JSON.stringify([order('R1'), order('R2'), order('R3')]),
        ),
      );
      expect(freshOrders(NOW).map((o) => o.ref)).toEqual(['R1', 'R2', 'R3']);
    });
  });

  describe('forgetExpiredOrders', () => {
    it('writes back no more than four fresh orders from a hand-edited list', () => {
      lastOrders.set([
        order('R1'),
        order('R2'),
        order('R3'),
        order('R4'),
        order('R5'),
      ]);
      forgetExpiredOrders(NOW);
      expect(storedRefs()).toEqual(['R1', 'R2', 'R3', 'R4']);
    });

    it('removes the stale orders alone and keeps the fresh ones in order', () => {
      lastOrders.set([
        order('NEW', NOW),
        order('OLD', NOW - 24 * HOUR - 1),
        order('EDGE', NOW - 24 * HOUR),
      ]);
      forgetExpiredOrders(NOW);
      expect(lastOrders.get().map((o) => o.ref)).toEqual(['NEW', 'EDGE']);
      expect(storedRefs()).toEqual(['NEW', 'EDGE']);
    });

    it('removes an order dated more than 5 minutes ahead', () => {
      lastOrders.set([
        order('A', NOW + 5 * MINUTE),
        order('B', NOW + 5 * MINUTE + 1),
      ]);
      forgetExpiredOrders(NOW);
      expect(lastOrders.get().map((o) => o.ref)).toEqual(['A']);
    });

    it('writes nothing when every order is fresh', () => {
      lastOrders.set([order('NEW', NOW)]);
      const listener = vi.fn();
      const stop = lastOrders.listen(listener);
      forgetExpiredOrders(NOW);
      stop();
      expect(listener).not.toHaveBeenCalled();
    });

    it('does nothing when none is saved', () => {
      forgetExpiredOrders(NOW);
      expect(lastOrders.get()).toEqual([]);
    });

    it('forgets with the current time when none is given', () => {
      lastOrders.set([order('OLD', Date.now() - 25 * HOUR)]);
      forgetExpiredOrders();
      expect(lastOrders.get()).toEqual([]);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('[]');
    });
  });

  describe('restoreLastOrder', () => {
    it('puts the lines of that order back into an empty cart and forgets only that order', () => {
      placeOrder([line('a', 10, 2), line('b', 5)], 'R1', NOW);
      placeOrder([line('c', 7)], 'R2', NOW + MINUTE);
      restoreLastOrder('R2', NOW + HOUR);
      expect(cartLines.get()).toEqual([line('c', 7)]);
      expect(lastOrders.get().map((o) => o.ref)).toEqual(['R1']);
      expect(storedRefs()).toEqual(['R1']);
    });

    it('restores an order that is not the newest, by its reference', () => {
      placeOrder([line('a', 10, 2)], 'R1', NOW);
      placeOrder([line('c', 7)], 'R2', NOW + MINUTE);
      restoreLastOrder('R1', NOW + HOUR);
      expect(cartLines.get()).toEqual([line('a', 10, 2)]);
      expect(lastOrders.get().map((o) => o.ref)).toEqual(['R2']);
    });

    it('adds the lines to a cart that is not empty, merging the same variant', () => {
      placeOrder([line('a', 10, 2), line('b', 5)], 'R1', NOW);
      addLine(line('a', 10, 1));
      addLine(line('c', 7));
      restoreLastOrder('R1', NOW + HOUR);
      expect(cartLines.get()).toEqual([
        line('a', 10, 3),
        line('c', 7),
        line('b', 5),
      ]);
      expect(lastOrders.get()).toEqual([]);
    });

    it('restores lines that do not alias the saved order', () => {
      placeOrder([line('a', 10, 2)], 'R1', NOW);
      const saved = lastOrders.get()[0]?.lines[0];
      restoreLastOrder('R1', NOW);
      addLine(line('a', 10, 5));
      expect(saved?.quantity).toBe(2);
    });

    it('forgets an expired order without restoring it, and keeps the others', () => {
      addLine(line('z', 1));
      lastOrders.set([order('NEW', NOW + 24 * HOUR), order('OLD', NOW)]);
      restoreLastOrder('OLD', NOW + 24 * HOUR + 1);
      expect(cartLines.get()).toEqual([line('z', 1)]);
      expect(lastOrders.get().map((o) => o.ref)).toEqual(['NEW']);
    });

    it('restores an order that is exactly 24 hours old', () => {
      placeOrder([line('a', 10)], 'R1', NOW);
      restoreLastOrder('R1', NOW + 24 * HOUR);
      expect(cartLines.get()).toEqual([line('a', 10)]);
    });

    it('restores nothing, and keeps every other order, for an unknown reference', () => {
      addLine(line('z', 1));
      lastOrders.set([order('R1', NOW)]);
      restoreLastOrder('NOPE', NOW);
      expect(cartLines.get()).toEqual([line('z', 1)]);
      expect(lastOrders.get().map((o) => o.ref)).toEqual(['R1']);
    });

    it('also drops stale orders from the list', () => {
      lastOrders.set([order('R1', NOW), order('OLD', NOW - 25 * HOUR)]);
      restoreLastOrder('R1', NOW);
      expect(lastOrders.get()).toEqual([]);
    });

    it('restores with the current time when none is given', () => {
      placeOrder([line('a', 10)], 'R1', Date.now());
      restoreLastOrder('R1');
      expect(cartLines.get()).toEqual([line('a', 10)]);
    });
  });
});

describe('parseLastOrders', () => {
  const valid = (ref = 'BF-0101-AAAA'): LastOrder => ({
    ref,
    lines: [line('a', 10)],
    createdAt: NOW,
  });
  const parse = (value: unknown) => parseLastOrders(JSON.stringify(value));

  it('reads a list of well-formed orders in their stored order', () => {
    expect(parse([valid('R1'), valid('R2')])).toEqual([
      valid('R1'),
      valid('R2'),
    ]);
  });

  it('reads an order with no lines', () => {
    expect(parse([{ ...valid(), lines: [] }])).toEqual([
      { ...valid(), lines: [] },
    ]);
  });

  it('reads an empty list', () => {
    expect(parse([])).toEqual([]);
  });

  it('refuses text that is not JSON', () => {
    expect(parseLastOrders('{not json')).toEqual([]);
    expect(parseLastOrders('')).toEqual([]);
  });

  it.each([
    ['null', null],
    ['a number', 7],
    ['a string', 'BF-0101-AAAA'],
    ['a single order, not a list', valid()],
  ])('gives an empty list for %s', (_name, value) => {
    expect(parse(value)).toEqual([]);
  });

  it('drops a malformed entry alone and keeps the rest in order', () => {
    expect(
      parse([valid('R1'), { ref: 7 }, null, 'x', valid('R2'), [valid('R3')]]),
    ).toEqual([valid('R1'), valid('R2')]);
  });

  it('drops an entry with a bad line, and keeps the good ones', () => {
    const bad = {
      ...valid('BAD'),
      lines: [{ ...line('a', 10), quantity: '2' }],
    };
    expect(parse([valid('R1'), bad, valid('R2')])).toEqual([
      valid('R1'),
      valid('R2'),
    ]);
  });

  it('keeps every well-formed entry: the cap is applied when the list is read', () => {
    expect(
      parse([
        valid('R1'),
        valid('R2'),
        valid('R3'),
        valid('R4'),
        valid('R5'),
      ]).map((o) => o.ref),
    ).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
  });

  it('loads saved orders when the page starts', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([valid('R1'), valid('R2')]),
    );
    vi.resetModules();
    const fresh = await import('./cart');
    expect(fresh.lastOrders.get()).toEqual([valid('R1'), valid('R2')]);
  });

  it('starts with no orders when the stored text is damaged', async () => {
    localStorage.setItem(STORAGE_KEY, '[{"ref": 7}');
    vi.resetModules();
    const fresh = await import('./cart');
    expect(fresh.lastOrders.get()).toEqual([]);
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

  describe('the optional image of a line', () => {
    const withImage = (image: unknown) =>
      parse({ ...valid(), lines: [{ ...line('a', 10), image }] });

    it('accepts a line without an image and a line with an image that has a text src', () => {
      expect(withImage(undefined)).not.toBeNull();
      const image = { src: '/img/whey.webp', alt: 'Whey' };
      expect(withImage(image)?.lines[0]?.image).toEqual(image);
      expect(withImage({ src: '/img/whey.webp' })).not.toBeNull();
    });

    it.each([
      ['an empty object', {}],
      ['a src that is a number', { src: 5 }],
      ['a src that is null', { src: null }],
      ['null', null],
      ['a string', '/img/whey.webp'],
      ['a number', 7],
      ['a list', ['/img/whey.webp']],
    ])('refuses an image that is %s', (_name, image) => {
      expect(withImage(image)).toBeNull();
    });
  });
});

describe('migrateLegacyOrder', () => {
  const legacy = (ref: string, createdAt: number = NOW): LastOrder =>
    order(ref, createdAt);

  /** A storage that holds the old key as the old store wrote it, and records writes. */
  function legacyStorage(initial: string | null) {
    const values = new Map<string, string>();
    if (initial !== null) values.set(LEGACY_ORDER_KEY, initial);
    const setItem = vi.fn((key: string, value: string) => {
      values.set(key, value);
    });
    return {
      values,
      setItem,
      getItem: (key: string) => values.get(key) ?? null,
    };
  }

  beforeEach(() => {
    clearCart();
    lastOrders.set([]);
    localStorage.removeItem(LEGACY_ORDER_KEY);
  });

  it('does nothing when reading the old key throws', () => {
    const storage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: vi.fn(),
    };
    expect(() => migrateLegacyOrder(NOW, storage)).not.toThrow();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(lastOrders.get()).toEqual([]);
  });

  it('does nothing when the localStorage getter itself throws', () => {
    const original = Object.getOwnPropertyDescriptor(
      globalThis,
      'localStorage',
    );
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('denied');
      },
    });
    try {
      expect(() => migrateLegacyOrder(NOW)).not.toThrow();
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
    }
  });

  it('names the old key', () => {
    expect(LEGACY_ORDER_KEY).toBe('biofitpro-last-order');
  });

  it('moves a valid order from the old key into the list and sets the old key to null', () => {
    const storage = legacyStorage(JSON.stringify(legacy('OLD1', NOW - HOUR)));
    migrateLegacyOrder(NOW, storage);
    expect(lastOrders.get()).toEqual([legacy('OLD1', NOW - HOUR)]);
    expect(storage.values.get(LEGACY_ORDER_KEY)).toBe('null');
    expect(storedRefs()).toEqual(['OLD1']);
  });

  it('puts the old order after the orders already in the list', () => {
    lastOrders.set([legacy('A', NOW), legacy('B', NOW - MINUTE)]);
    migrateLegacyOrder(
      NOW,
      legacyStorage(JSON.stringify(legacy('OLD1', NOW - HOUR))),
    );
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['A', 'B', 'OLD1']);
  });

  it('keeps the cap: a full list leaves the old order out', () => {
    lastOrders.set([
      legacy('A', NOW),
      legacy('B', NOW),
      legacy('C', NOW),
      legacy('D', NOW),
    ]);
    migrateLegacyOrder(
      NOW,
      legacyStorage(JSON.stringify(legacy('OLD1', NOW - HOUR))),
    );
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('does not add the old order twice when the list already has its reference', () => {
    lastOrders.set([legacy('SAME', NOW)]);
    migrateLegacyOrder(
      NOW,
      legacyStorage(JSON.stringify(legacy('SAME', NOW - HOUR))),
    );
    expect(lastOrders.get()).toEqual([legacy('SAME', NOW - HOUR)]);
  });

  it('drops a stale old order but still sets the old key to null', () => {
    const storage = legacyStorage(
      JSON.stringify(legacy('OLD1', NOW - 24 * HOUR - 1)),
    );
    migrateLegacyOrder(NOW, storage);
    expect(lastOrders.get()).toEqual([]);
    expect(storage.values.get(LEGACY_ORDER_KEY)).toBe('null');
  });

  it('keeps an old order that is exactly 24 hours old', () => {
    migrateLegacyOrder(
      NOW,
      legacyStorage(JSON.stringify(legacy('OLD1', NOW - 24 * HOUR))),
    );
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['OLD1']);
  });

  it.each([
    ['text that is not JSON', '{not json'],
    [
      'an order with no reference',
      JSON.stringify({ lines: [], createdAt: NOW }),
    ],
    ['a list', JSON.stringify([legacy('OLD1')])],
    [
      'an order with a bad line',
      JSON.stringify({ ...legacy('OLD1'), lines: [{}] }),
    ],
  ])('ignores a malformed old value (%s) and clears it', (_name, text) => {
    lastOrders.set([legacy('A', NOW)]);
    const storage = legacyStorage(text);
    migrateLegacyOrder(NOW, storage);
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['A']);
    expect(storage.values.get(LEGACY_ORDER_KEY)).toBe('null');
  });

  it('does nothing, and writes nothing, when the old key is absent', () => {
    const storage = legacyStorage(null);
    migrateLegacyOrder(NOW, storage);
    expect(lastOrders.get()).toEqual([]);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('does nothing, and writes nothing, when the old key already holds null', () => {
    const storage = legacyStorage('null');
    lastOrders.set([legacy('A', NOW)]);
    migrateLegacyOrder(NOW, storage);
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['A']);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('migrates once: a second call finds the old key at null', () => {
    const storage = legacyStorage(JSON.stringify(legacy('OLD1', NOW)));
    migrateLegacyOrder(NOW, storage);
    lastOrders.set([]);
    migrateLegacyOrder(NOW, storage);
    expect(lastOrders.get()).toEqual([]);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  it('uses the real localStorage and the current time by default', () => {
    localStorage.setItem(
      LEGACY_ORDER_KEY,
      JSON.stringify(legacy('OLD1', Date.now())),
    );
    migrateLegacyOrder();
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['OLD1']);
    expect(localStorage.getItem(LEGACY_ORDER_KEY)).toBe('null');
  });

  it('drops a stale order with the current time by default', () => {
    localStorage.setItem(
      LEGACY_ORDER_KEY,
      JSON.stringify(legacy('OLD1', Date.now() - 25 * HOUR)),
    );
    migrateLegacyOrder();
    expect(lastOrders.get()).toEqual([]);
  });
});

describe('undoing a removal', () => {
  beforeEach(() => clearCart());

  const ids = () => cartLines.get().map((l) => [l.variantId, l.quantity]);
  const addThree = () => {
    addLine(line('a', 10));
    addLine(line('b', 5, 3));
    addLine(line('c', 2));
  };

  it('puts a removed line back in its place with its quantity', () => {
    addThree();
    const removal = removeLine('b');
    expect(removal?.title).toBe('T');
    expect(ids()).toEqual([
      ['a', 1],
      ['c', 1],
    ]);
    if (removal) undoRemoval(removal);
    expect(ids()).toEqual([
      ['a', 1],
      ['b', 3],
      ['c', 1],
    ]);
  });

  it('names the product that was removed, not another one of the cart', () => {
    addLine({ ...line('a', 10), title: 'Whey' });
    addLine({ ...line('b', 5), title: 'Creatina' });
    expect(removeLine('b')?.title).toBe('Creatina');
  });

  it('puts an emptied cart back', () => {
    addThree();
    const removal = emptyCart();
    expect(removal?.title).toBeUndefined();
    expect(ids()).toEqual([]);
    if (removal) undoRemoval(removal);
    expect(ids()).toHaveLength(3);
  });

  it('does nothing once the cart has changed again', () => {
    addThree();
    const removal = removeLine('b');
    addLine(line('d', 1));
    if (removal) undoRemoval(removal);
    expect(ids()).toEqual([
      ['a', 1],
      ['c', 1],
      ['d', 1],
    ]);
  });

  it('has nothing to undo for an unknown line or an empty cart', () => {
    expect(removeLine('a')).toBeUndefined();
    expect(emptyCart()).toBeUndefined();
    addLine(line('a', 10));
    expect(removeLine('z')).toBeUndefined();
    expect(ids()).toEqual([['a', 1]]);
  });
});

describe('the price and names of a merged line', () => {
  const old: CartLine = {
    variantId: 'v1',
    productHandle: 'whey',
    title: 'Whey',
    variantTitle: 'Oreo',
    price: { amount: 20, currency: 'USD' },
    quantity: 1,
  };
  const newer: CartLine = {
    ...old,
    title: 'Whey Plus',
    price: { amount: 25, currency: 'USD' },
  };

  beforeEach(() => {
    clearCart();
    lastOrders.set([]);
  });

  it('are those of the line being added', () => {
    addLine(old);
    addLine(newer);
    expect(cartLines.get()).toEqual([{ ...newer, quantity: 2 }]);
  });

  it('are those already in the cart when a saved order is put back', () => {
    saveOrder([old], 'R1');
    addLine(newer);
    restoreLastOrder('R1');
    expect(cartLines.get()).toEqual([{ ...newer, quantity: 2 }]);
  });
});
