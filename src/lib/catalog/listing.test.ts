import { describe, expect, it } from 'vitest';
import {
  comboProducts,
  firstCategories,
  firstInOrder,
  handlesFromDetail,
  hasCombos,
  isSortMode,
  itemsByHandles,
  LISTING_PAGE_SIZE,
  listedItems,
  resultCountText,
  SORT_MODES,
  sortFromQuery,
  sortItems,
  visibleCount,
} from './listing';

const makeItem = (index: number, price: number) => ({ index, price });

const COUNT = {
  one: 'Mostrando {shown} de {total} producto',
  many: 'Mostrando {shown} de {total} productos',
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

describe('hasCombos', () => {
  it('is true when one product is a combo, whatever the others are', () => {
    expect(hasCombos([{ isCombo: false }, { isCombo: true }])).toBe(true);
  });

  it('is false when no product is a combo, or the catalog is empty', () => {
    expect(hasCombos([{ isCombo: false }, { handle: 'sin-marca' }])).toBe(
      false,
    );
    expect(hasCombos([])).toBe(false);
  });
});

describe('itemsByHandles', () => {
  const items = [
    { handle: 'whey-gold', name: 'a' },
    { handle: 'creatina', name: 'b' },
    { handle: 'omega-3', name: 'c' },
  ];
  const names = (found: readonly { name: string }[]): string[] =>
    found.map((item) => item.name);

  it('keeps the items the handles name, in the order of the handles', () => {
    expect(names(itemsByHandles(items, ['omega-3', 'whey-gold']))).toEqual([
      'c',
      'a',
    ]);
  });

  it('skips a handle that no item has', () => {
    expect(names(itemsByHandles(items, ['nope', 'creatina']))).toEqual(['b']);
  });

  it('counts a handle given twice once, at its first place', () => {
    expect(
      names(itemsByHandles(items, ['creatina', 'whey-gold', 'creatina'])),
    ).toEqual(['b', 'a']);
  });

  it('keeps the first of two items that share a handle', () => {
    const twins = [
      { handle: 'x', name: 'first' },
      { handle: 'x', name: 'second' },
    ];
    expect(names(itemsByHandles(twins, ['x']))).toEqual(['first']);
  });

  it('gives nothing for no handles, or for no items', () => {
    expect(itemsByHandles(items, [])).toEqual([]);
    expect(itemsByHandles([], ['whey-gold'])).toEqual([]);
  });

  it('matches a handle exactly, never by a prefix, a case or a prototype key', () => {
    expect(
      names(
        itemsByHandles(items, [
          'whey',
          'WHEY-GOLD',
          '__proto__',
          'constructor',
          'toString',
        ]),
      ),
    ).toEqual([]);
  });

  it('gives back the item objects themselves', () => {
    expect(itemsByHandles(items, ['creatina'])[0]).toBe(items[1]);
  });
});

describe('listedItems', () => {
  const items = [
    { handle: 'a', index: 0, price: 30 },
    { handle: 'b', index: 1, price: 10 },
    { handle: 'c', index: 2, price: 20 },
  ];

  it.each([null, undefined])(
    'lists every item with its own index when the handles are %s',
    (handles) => {
      expect(listedItems(items, handles)).toEqual(items);
    },
  );

  it('gives a new array when there are no handles', () => {
    expect(listedItems(items, null)).not.toBe(items);
  });

  it('lists the named items in the order of the handles, with that order as their index', () => {
    expect(listedItems(items, ['c', 'a'])).toEqual([
      { handle: 'c', index: 0, price: 20 },
      { handle: 'a', index: 1, price: 30 },
    ]);
  });

  it('lists nothing for an empty list of handles', () => {
    expect(listedItems(items, [])).toEqual([]);
  });

  it('skips the handles that name no item', () => {
    expect(listedItems(items, ['zz', 'b'])).toEqual([
      { handle: 'b', index: 0, price: 10 },
    ]);
  });

  it('sorts the named items by price with sortItems, under their handle order', () => {
    const listed = listedItems(items, ['a', 'b', 'c']);
    expect(sortItems(listed, 'price-asc').map((i) => i.handle)).toEqual([
      'b',
      'c',
      'a',
    ]);
    expect(sortItems(listed, 'popular').map((i) => i.handle)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});

describe('handlesFromDetail', () => {
  it('keeps the strings of a list, in order', () => {
    expect(handlesFromDetail(['b', 'a'])).toEqual(['b', 'a']);
  });

  it('keeps an empty list as an empty list, which is not no list', () => {
    expect(handlesFromDetail([])).toEqual([]);
  });

  it('drops the values of a list that are not strings', () => {
    expect(
      handlesFromDetail(['a', 1, null, undefined, { handle: 'b' }, 'c']),
    ).toEqual(['a', 'c']);
  });

  it.each([undefined, null, 'whey-gold', 3, true, { 0: 'a' }])(
    'gives no list for %j',
    (detail) => {
      expect(handlesFromDetail(detail)).toBeNull();
    },
  );
});

describe('resultCountText', () => {
  it('fills in the shown and the total', () => {
    expect(resultCountText(COUNT, { shown: 12, total: 15 })).toBe(
      'Mostrando 12 de 15 productos',
    );
  });

  it('uses the singular text for exactly one product', () => {
    expect(resultCountText(COUNT, { shown: 1, total: 1 })).toBe(
      'Mostrando 1 de 1 producto',
    );
  });

  it.each([0, 2, 3, 15, 108])(
    'uses the plural text for %s products',
    (total) => {
      expect(resultCountText(COUNT, { shown: total, total })).toBe(
        `Mostrando ${total} de ${total} productos`,
      );
    },
  );

  it('fills the placeholders in any place of the copy', () => {
    expect(
      resultCountText(
        { one: 'uno', many: '{total} en total, {shown} visibles' },
        { shown: 0, total: 0 },
      ),
    ).toBe('0 en total, 0 visibles');
  });

  it('keeps the dollar signs of the copy and the placeholders it does not know', () => {
    expect(
      resultCountText(
        { one: 'uno', many: '{shown} $& {n} {total}' },
        { shown: 1, total: 2 },
      ),
    ).toBe('1 $& {n} 2');
  });
});

describe('firstCategories', () => {
  const collection = (handle: string) => ({ handle });

  it('takes the first categories in catalog order', () => {
    const collections = ['a', 'b', 'c', 'd', 'e'].map(collection);
    expect(firstCategories(collections, 4).map((c) => c.handle)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });

  it('leaves the frontpage collection out, and does not count it', () => {
    const collections = ['frontpage', 'a', 'b', 'c', 'd', 'e'].map(collection);
    expect(firstCategories(collections, 4).map((c) => c.handle)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });

  it('gives every category when there are fewer than the count', () => {
    const collections = ['frontpage', 'a', 'b'].map(collection);
    expect(firstCategories(collections, 4).map((c) => c.handle)).toEqual([
      'a',
      'b',
    ]);
  });

  it('keeps a category whose handle only looks like the frontpage one', () => {
    const collections = ['Frontpage', 'frontpage-2'].map(collection);
    expect(firstCategories(collections, 4).map((c) => c.handle)).toEqual([
      'Frontpage',
      'frontpage-2',
    ]);
  });
});

describe('firstInOrder', () => {
  const items = [
    { handle: 'a' },
    { handle: 'b' },
    { handle: 'c' },
    { handle: 'd' },
  ];
  const handles = (list: readonly { handle: string }[]) =>
    list.map((item) => item.handle);

  it('puts the picked items first, in the order of the list, then the rest in the order they came', () => {
    expect(handles(firstInOrder(items, ['c', 'a']))).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('takes the reference objects of a content file as well as handles', () => {
    expect(handles(firstInOrder(items, [{ id: 'd' }, 'b']))).toEqual([
      'd',
      'b',
      'a',
      'c',
    ]);
  });

  it('skips a name no item has, a name given twice, and a name of an item outside the list', () => {
    const inList = [{ handle: 'a' }, { handle: 'b' }];
    expect(handles(firstInOrder(inList, ['x', 'b', 'b', 'z', 'a']))).toEqual([
      'b',
      'a',
    ]);
    expect(handles(firstInOrder(inList, ['d']))).toEqual(['a', 'b']);
  });

  it('gives the items as they are with no list, and with an empty list', () => {
    expect(handles(firstInOrder(items, undefined))).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
    expect(handles(firstInOrder(items, null))).toEqual(['a', 'b', 'c', 'd']);
    expect(handles(firstInOrder(items, []))).toEqual(['a', 'b', 'c', 'd']);
  });
});
