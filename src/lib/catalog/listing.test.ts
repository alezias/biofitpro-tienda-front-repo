import { describe, expect, it } from 'vitest';
import {
  comboProducts,
  isSortMode,
  LISTING_PAGE_SIZE,
  SORT_MODES,
  sortFromQuery,
  sortItems,
  visibleCount,
} from './listing';

const makeItem = (index: number, price: number) => ({ index, price });

describe('listing constants', () => {
  it('shows 12 cards per page and offers the three sort modes in order', () => {
    expect(LISTING_PAGE_SIZE).toBe(12);
    expect(SORT_MODES).toEqual(['popular', 'price-asc', 'price-desc']);
  });
});

describe('isSortMode', () => {
  it.each(['popular', 'price-asc', 'price-desc'])('accepts %s', (value) => {
    expect(isSortMode(value)).toBe(true);
  });

  it.each([
    'Popular',
    'price-asc ',
    'price_asc',
    'title',
    '',
    '__proto__',
    'constructor',
    'toString',
    null,
    undefined,
    3,
  ])('refuses %s', (value) => {
    expect(isSortMode(value)).toBe(false);
  });
});

describe('sortFromQuery', () => {
  it.each([
    ['?orden=price-asc', 'price-asc'],
    ['?orden=price-desc', 'price-desc'],
    ['?orden=popular', 'popular'],
    ['?foo=1&orden=price-desc', 'price-desc'],
  ])('reads %s as %s', (search, mode) => {
    expect(sortFromQuery(search)).toBe(mode);
  });

  it.each([
    '',
    '?',
    '?orden=',
    '?orden=bogus',
    '?orden=__proto__',
    '?orden=constructor',
    '?ORDEN=price-asc',
    '?other=price-asc',
  ])('falls back to popular for %s', (search) => {
    expect(sortFromQuery(search)).toBe('popular');
  });
});

describe('sortItems', () => {
  const items = [
    makeItem(0, 30),
    makeItem(1, 10),
    makeItem(2, 20),
    makeItem(3, 10),
    makeItem(4, 40),
  ];

  it('returns the catalog order for "popular", whatever order it is given in', () => {
    const shuffled = [items[3], items[0], items[4], items[1], items[2]];
    expect(sortItems(shuffled, 'popular').map((i) => i.index)).toEqual([
      0, 1, 2, 3, 4,
    ]);
  });

  it('sorts by price, lowest first, and keeps the catalog order on equal prices', () => {
    expect(sortItems(items, 'price-asc').map((i) => i.index)).toEqual([
      1, 3, 2, 0, 4,
    ]);
  });

  it('sorts by price, highest first, and keeps the catalog order on equal prices', () => {
    expect(sortItems(items, 'price-desc').map((i) => i.index)).toEqual([
      4, 0, 2, 1, 3,
    ]);
  });

  it('compares whole cents, so float noise does not reorder equal prices', () => {
    const noisy = [makeItem(0, 0.1 + 0.2), makeItem(1, 0.3)];
    expect(sortItems(noisy, 'price-asc').map((i) => i.index)).toEqual([0, 1]);
    expect(sortItems(noisy, 'price-desc').map((i) => i.index)).toEqual([0, 1]);
  });

  it('does not change the array it is given', () => {
    const input = [makeItem(0, 30), makeItem(1, 10)];
    const before = [...input];
    sortItems(input, 'price-asc');
    expect(input).toEqual(before);
  });

  it('returns an empty list for no items', () => {
    expect(sortItems([], 'price-asc')).toEqual([]);
  });
});

describe('visibleCount', () => {
  it.each([
    // [pages, perPage, total, visible]
    [1, 12, 45, 12],
    [2, 12, 45, 24],
    [3, 12, 45, 36],
    [4, 12, 45, 45],
    [5, 12, 45, 45],
    [1, 12, 12, 12],
    [2, 12, 12, 12],
    [1, 12, 13, 12],
    [2, 12, 13, 13],
    [1, 12, 11, 11],
    [1, 12, 0, 0],
    [1, 12, 1, 1],
  ])(
    'shows %i page(s) of %i out of %i as %i',
    (pages, perPage, total, visible) => {
      expect(visibleCount(pages, perPage, total)).toBe(visible);
    },
  );

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'shows nothing for the page count %s',
    (pages) => {
      expect(visibleCount(pages, 12, 45)).toBe(0);
    },
  );
});

describe('comboProducts', () => {
  it('keeps the combos, in catalog order, and drops the rest', () => {
    const products = [
      { handle: 'a', isCombo: false },
      { handle: 'b', isCombo: true },
      { handle: 'c' },
      { handle: 'd', isCombo: true },
    ];
    expect(comboProducts(products).map((p) => p.handle)).toEqual(['b', 'd']);
  });

  it('returns no products when none is a combo', () => {
    expect(comboProducts([{ isCombo: false }])).toEqual([]);
  });
});
