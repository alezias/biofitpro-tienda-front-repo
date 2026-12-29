import { describe, expect, it } from 'vitest';
import type { Product } from '../commerce/types';
import {
  categoryOrder,
  phoneTrail,
  productCrumbs,
  productFacts,
  relatedProducts,
} from './product-page';

const makeProduct = (handle: string, collectionHandles: string[]): Product =>
  ({
    id: handle,
    handle,
    title: handle,
    sku: `BFP-X-${handle}`,
    description: '',
    images: [],
    price: { amount: 10, currency: 'USD' },
    variants: [],
    tags: [],
    collectionHandles,
  }) as Product;

describe('productCrumbs', () => {
  it('goes from home through the shop and the category to the product', () => {
    expect(
      productCrumbs(
        { title: 'Whey Protein' },
        { title: 'Proteínas', handle: 'proteinas' },
        'Inicio',
        'Tienda',
      ),
    ).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Proteínas', href: '/tienda/proteinas/' },
      { label: 'Whey Protein' },
    ]);
  });

  it('skips the category step but keeps the shop when the product has none', () => {
    expect(
      productCrumbs({ title: 'Whey Protein' }, null, 'Inicio', 'Tienda'),
    ).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Whey Protein' },
    ]);
  });
});

describe('phoneTrail', () => {
  it('keeps the shop and the category of a product page', () => {
    expect(
      phoneTrail([
        { label: 'Inicio', href: '/' },
        { label: 'Tienda', href: '/tienda/' },
        { label: 'Proteínas', href: '/tienda/proteinas/' },
        { label: 'Whey Protein' },
      ]),
    ).toEqual([
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Proteínas', href: '/tienda/proteinas/' },
    ]);
  });

  it('keeps only the shop of a product with no category', () => {
    expect(
      phoneTrail([
        { label: 'Inicio', href: '/' },
        { label: 'Tienda', href: '/tienda/' },
        { label: 'Whey Protein' },
      ]),
    ).toEqual([{ label: 'Tienda', href: '/tienda/' }]);
  });

  it('keeps only the shop of a category page', () => {
    expect(
      phoneTrail([
        { label: 'Inicio', href: '/' },
        { label: 'Tienda', href: '/tienda/' },
        { label: 'Proteínas' },
      ]),
    ).toEqual([{ label: 'Tienda', href: '/tienda/' }]);
  });

  it('leaves out an item without a link', () => {
    expect(
      phoneTrail([
        { label: 'Inicio', href: '/' },
        { label: 'Sin enlace' },
        { label: 'Tienda', href: '/tienda/' },
        { label: 'Página' },
      ]),
    ).toEqual([{ label: 'Tienda', href: '/tienda/' }]);
  });

  it.each([
    [[]],
    [[{ label: 'Inicio' }]],
    [[{ label: 'Inicio', href: '/' }, { label: 'Buscar' }]],
  ])('is empty when no page sits between home and the page: %j', (items) => {
    expect(phoneTrail(items)).toEqual([]);
  });
});

describe('productFacts', () => {
  it.each([
    [{ size: '4 lb', servings: 60 }, '4 lb · 60 porciones'],
    [{ size: '4 lb' }, '4 lb'],
    [{ servings: 1 }, '1 porciones'],
    [{ size: '', servings: 0 }, '0 porciones'],
    [{}, ''],
  ])('builds the facts line of %j', (product, expected) => {
    expect(productFacts(product, '{servings} porciones')).toBe(expected);
  });

  it('fills the servings placeholder from the copy', () => {
    expect(productFacts({ servings: 30 }, 'Rinde {servings}')).toBe('Rinde 30');
  });
});

describe('relatedProducts', () => {
  const catalog = [
    makeProduct('a', ['proteinas']),
    makeProduct('b', ['creatinas']),
    makeProduct('c', ['proteinas', 'combos']),
    makeProduct('d', ['proteinas']),
    makeProduct('e', ['proteinas']),
    makeProduct('f', []),
  ];

  it('lists the other products of the same category in catalog order', () => {
    const current = catalog[0]!;
    expect(relatedProducts(catalog, current, 3).map((p) => p.handle)).toEqual([
      'c',
      'd',
      'e',
    ]);
  });

  it('fills the count with the rest of the catalog after the same category', () => {
    const current = catalog[0]!;
    expect(relatedProducts(catalog, current, 4).map((p) => p.handle)).toEqual([
      'c',
      'd',
      'e',
      'b',
    ]);
    expect(relatedProducts(catalog, current, 8).map((p) => p.handle)).toEqual([
      'c',
      'd',
      'e',
      'b',
      'f',
    ]);
  });

  it('keeps a product of the same category ahead of an earlier one of another', () => {
    const current = catalog[1]!;
    expect(relatedProducts(catalog, current, 2).map((p) => p.handle)).toEqual([
      'a',
      'c',
    ]);
  });

  it('shows at most the count given', () => {
    const current = catalog[0]!;
    expect(relatedProducts(catalog, current, 2).map((p) => p.handle)).toEqual([
      'c',
      'd',
    ]);
  });

  it('leaves the product itself out', () => {
    const current = catalog[2]!;
    expect(relatedProducts(catalog, current, 8).map((p) => p.handle)).toEqual([
      'a',
      'd',
      'e',
      'b',
      'f',
    ]);
  });

  it('shows nothing for a count of zero or less', () => {
    const current = catalog[0]!;
    expect(relatedProducts(catalog, current, 0)).toEqual([]);
    expect(relatedProducts(catalog, current, -1)).toEqual([]);
  });

  it('falls back to the catalog order for a product without categories', () => {
    const current = catalog[5]!;
    expect(relatedProducts(catalog, current, 4).map((p) => p.handle)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });

  it('matches only real categories, not object keys', () => {
    const other = makeProduct('other', ['toString']);
    const same = makeProduct('same', ['constructor']);
    const odd = makeProduct('odd', ['constructor']);
    // A prototype-key match would rank `other` as a same-category product, ahead of `same`.
    expect(
      relatedProducts([other, same, odd], odd, 4).map((p) => p.handle),
    ).toEqual(['same', 'other']);
  });
});

describe('categoryOrder and the related products of a category with a list', () => {
  const catalog = [
    makeProduct('a', ['mezclas']),
    makeProduct('b', ['mezclas']),
    makeProduct('c', ['mezclas']),
    makeProduct('d', ['otra']),
  ];
  const current = makeProduct('a', ['mezclas']);

  it('puts the picked products of the category first, and ignores a name outside it', () => {
    const mezclas = { handle: 'mezclas', firstProducts: ['d', 'c'] };
    expect(categoryOrder(catalog, mezclas).map((p) => p.handle)).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('keeps the catalog order for a category with no list, or with a list of other names', () => {
    const expected = ['a', 'b', 'c', 'd'];
    expect(
      categoryOrder(catalog, { handle: 'mezclas' }).map((p) => p.handle),
    ).toEqual(expected);
    expect(
      categoryOrder(catalog, { handle: 'mezclas', firstProducts: ['d'] }).map(
        (p) => p.handle,
      ),
    ).toEqual(expected);
    expect(categoryOrder(catalog, null).map((p) => p.handle)).toEqual(expected);
  });

  it('shows the picked product first among the related products, and the rest as before', () => {
    const mezclas = { handle: 'mezclas', firstProducts: ['d', 'c'] };
    expect(
      relatedProducts(catalog, current, 8, mezclas).map((p) => p.handle),
    ).toEqual(['c', 'b', 'd']);
  });

  it('gives the related products of a category with no list as before', () => {
    expect(
      relatedProducts(catalog, current, 8, { handle: 'mezclas' }).map(
        (p) => p.handle,
      ),
    ).toEqual(['b', 'c', 'd']);
    expect(relatedProducts(catalog, current, 8).map((p) => p.handle)).toEqual([
      'b',
      'c',
      'd',
    ]);
  });
});
