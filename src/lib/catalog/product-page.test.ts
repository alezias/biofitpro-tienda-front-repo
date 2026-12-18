import { describe, expect, it } from 'vitest';
import type { Product } from '../commerce/types';
import { productCrumbs, productFacts, relatedProducts } from './product-page';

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
  it('goes from home through the category to the product', () => {
    expect(
      productCrumbs(
        { title: 'Whey Protein' },
        { title: 'Proteínas', handle: 'proteinas' },
        'Inicio',
      ),
    ).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Proteínas', href: '/tienda/proteinas/' },
      { label: 'Whey Protein' },
    ]);
  });

  it('skips the category step when the product has none', () => {
    expect(productCrumbs({ title: 'Whey Protein' }, null, 'Inicio')).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Whey Protein' },
    ]);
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
    expect(relatedProducts(catalog, current, 4).map((p) => p.handle)).toEqual([
      'c',
      'd',
      'e',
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
    ]);
  });

  it('shows nothing for a count of zero or less', () => {
    const current = catalog[0]!;
    expect(relatedProducts(catalog, current, 0)).toEqual([]);
    expect(relatedProducts(catalog, current, -1)).toEqual([]);
  });

  it('has no related products without categories', () => {
    const current = catalog[5]!;
    expect(relatedProducts(catalog, current, 4)).toEqual([]);
  });

  it('matches only real categories, not object keys', () => {
    const odd = makeProduct('g', ['constructor']);
    expect(
      relatedProducts([makeProduct('h', ['toString']), odd], odd, 4),
    ).toEqual([]);
  });
});
