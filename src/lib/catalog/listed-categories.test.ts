import { describe, expect, it } from 'vitest';
import { isListed, listedCategories } from './listed-categories';

const onSale = [
  { collectionHandles: ['proteinas', 'mezclas'] },
  { collectionHandles: ['mezclas'] },
];

describe('isListed', () => {
  it('lists a category with a product on sale in it', () => {
    expect(isListed({ handle: 'proteinas' }, onSale)).toBe(true);
  });

  it('leaves out a category with no product on sale', () => {
    expect(isListed({ handle: 'creatinas' }, onSale)).toBe(false);
  });

  it('leaves out a hidden category, even with a product on sale in it', () => {
    expect(isListed({ handle: 'mezclas', draft: true }, onSale)).toBe(false);
  });
});

describe('listedCategories', () => {
  it('keeps the order of the categories and drops the ones the lists do not show', () => {
    const collections = [
      { handle: 'creatinas' },
      { handle: 'mezclas', draft: true },
      { handle: 'proteinas' },
      { handle: 'mezclas-2' },
    ];
    expect(listedCategories(collections, onSale)).toStrictEqual([
      { handle: 'proteinas' },
    ]);
  });
});
