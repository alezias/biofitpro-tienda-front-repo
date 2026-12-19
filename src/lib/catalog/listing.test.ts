import { describe, expect, it } from 'vitest';
import type { Product } from '../commerce/types';
import {
  cardSearchText,
  comboProducts,
  filterByQuery,
  isSortMode,
  LISTING_PAGE_SIZE,
  passesQuery,
  resultCountText,
  SORT_MODES,
  sortFromQuery,
  sortItems,
  visibleCount,
} from './listing';
import { buildSearchEntry, categoryTitles, searchText } from './search';

const makeItem = (index: number, price: number) => ({ index, price });

const usd = (amount: number) => ({ amount, currency: 'USD' });

const makeProduct = (over: Partial<Product> = {}): Product => ({
  id: 'p1',
  handle: 'whey-gold',
  title: 'Whey Gold',
  sku: 'BFP-PRO-001',
  description: 'A long description that the search never reads',
  images: [],
  price: usd(15),
  variants: [
    {
      id: 'v1',
      sku: 'BFP-PRO-001',
      title: 'Default',
      price: usd(15),
      available: true,
    },
  ],
  tags: [],
  collectionHandles: [],
  benefits: [],
  ...over,
});

const COPY = {
  resultCount: 'Mostrando {shown} de {total} productos',
  queryCount: {
    one: '{n} resultado para «{q}»',
    many: '{n} resultados para «{q}»',
  },
};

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

describe('cardSearchText', () => {
  const collections = [
    { handle: 'frontpage', title: 'Inicio' },
    { handle: 'proteinas', title: 'Proteínas' },
    { handle: 'vitaminas', title: 'Vitaminas' },
  ];

  it('joins the title, brand, category titles and tags, normalized', () => {
    const product = makeProduct({
      title: 'Whey Gold 2 lb',
      brand: 'Monverd',
      collectionHandles: ['proteinas', 'frontpage', 'vitaminas'],
      tags: ['Sabor: Chocolate'],
    });
    expect(cardSearchText(product, collections)).toBe(
      'whey gold 2 lb monverd proteinas vitaminas sabor chocolate',
    );
  });

  it('leaves out a missing brand and a handle that names no category', () => {
    const product = makeProduct({
      title: 'Omega',
      collectionHandles: ['desconocida'],
    });
    expect(cardSearchText(product, collections)).toBe('omega');
  });

  it('gives the text the index entry of the same product gives', () => {
    const product = makeProduct({
      title: 'Whey Gold 2 lb',
      brand: 'Monverd',
      collectionHandles: ['proteinas', 'vitaminas'],
      tags: ['Chocolate'],
    });
    const entry = buildSearchEntry(
      product,
      categoryTitles(product, collections),
      null,
    );
    expect(cardSearchText(product, collections)).toBe(searchText(entry));
  });
});

describe('passesQuery', () => {
  it.each([
    ['whey gold', 'whey'],
    ['whey gold', 'gold whey'],
    ['whey gold', 'go'],
    ['whey gold', 'whey go'],
    ['proteina whey', 'proteina'],
  ])('lets the text %j pass the query %j', (text, query) => {
    expect(passesQuery(text, query)).toBe(true);
  });

  it.each([
    ['whey gold', 'whey monverd'],
    ['whey gold', 'oldd'],
    ['whey gold', 'hey'],
    ['whey gold', 'whey goldx'],
    ['whey gold', 'gold whey x'],
  ])('stops the text %j for the query %j', (text, query) => {
    expect(passesQuery(text, query)).toBe(false);
  });

  it.each([
    ['whey gold', 'w'],
    ['whey gold', ''],
    ['whey gold', '  '],
    ['whey gold', '!!'],
  ])(
    'passes the text %j for the query %j, which is too short to search',
    (text, query) => {
      expect(passesQuery(text, query)).toBe(true);
    },
  );
});

describe('filterByQuery', () => {
  const items = [
    { text: 'whey gold', name: 'a' },
    { text: 'creatina monohidrato', name: 'b' },
    { text: 'whey monverd', name: 'c' },
    { text: 'omega', name: 'd' },
  ];

  it('keeps the matching items, in their order', () => {
    expect(filterByQuery(items, 'whey').map((item) => item.name)).toEqual([
      'a',
      'c',
    ]);
  });

  it('keeps every item for a query too short to search', () => {
    expect(filterByQuery(items, 'w').map((item) => item.name)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });

  it('keeps nothing when no item matches', () => {
    expect(filterByQuery(items, 'xyz')).toEqual([]);
  });
});

describe('resultCountText', () => {
  it('shows the plain count when there is no search', () => {
    expect(resultCountText(COPY, { shown: 12, total: 15, query: '' })).toBe(
      'Mostrando 12 de 15 productos',
    );
  });

  it('shows the plain count for a query too short to search', () => {
    expect(resultCountText(COPY, { shown: 15, total: 15, query: 'w' })).toBe(
      'Mostrando 15 de 15 productos',
    );
  });

  it('uses the one form for exactly one product found', () => {
    expect(
      resultCountText(COPY, { shown: 1, total: 1, query: 'whey monverd' }),
    ).toBe('1 resultado para «whey monverd»');
  });

  it.each([
    [0, '0 resultados para «xyz»'],
    [2, '2 resultados para «xyz»'],
    [51, '51 resultados para «xyz»'],
  ])('uses the many form for %i products found', (total, text) => {
    expect(resultCountText(COPY, { shown: 0, total, query: 'xyz' })).toBe(text);
  });

  it('counts the products found, not the products shown', () => {
    expect(
      resultCountText(COPY, { shown: 12, total: 30, query: 'vitamina' }),
    ).toBe('30 resultados para «vitamina»');
  });

  it('shows the query trimmed', () => {
    expect(
      resultCountText(COPY, { shown: 3, total: 3, query: '  whey  ' }),
    ).toBe('3 resultados para «whey»');
  });

  it('shows markup in the query as typed text', () => {
    expect(
      resultCountText(COPY, { shown: 3, total: 3, query: '<b>&amp;</b>' }),
    ).toBe('3 resultados para «<b>&amp;</b>»');
  });

  it('keeps placeholders and dollar signs in the query as typed', () => {
    expect(
      resultCountText(COPY, { shown: 2, total: 2, query: '{shown} $& whey' }),
    ).toBe('2 resultados para «{shown} $& whey»');
  });
});
