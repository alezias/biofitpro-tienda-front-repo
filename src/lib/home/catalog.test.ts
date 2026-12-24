import { describe, expect, it } from 'vitest';
import type { Collection, Product } from '../commerce/types';
import {
  buildImage,
  categoryTiles,
  comboProducts,
  featuredProducts,
  heroPackshots,
  heroProduct,
} from './catalog';

function makeProduct(
  overrides: Partial<Product> & Pick<Product, 'handle'>,
): Product {
  return {
    id: overrides.handle,
    title: overrides.handle,
    sku: 'BFP-PRO-001',
    description: '',
    images: [],
    price: { amount: 10, currency: 'USD' },
    variants: [],
    tags: [],
    collectionHandles: [],
    ...overrides,
  };
}

function makeCategory(
  overrides: Partial<Collection> & Pick<Collection, 'handle'>,
): Collection {
  return {
    id: overrides.handle,
    title: overrides.handle,
    description: '',
    ...overrides,
  };
}

describe('categoryTiles', () => {
  it('returns the tiles in the order of the handles, with title, accent, icon and link', () => {
    const categories = [
      makeCategory({
        handle: 'creatinas',
        title: 'Creatinas',
        accent: 'default',
        icon: 'bolt',
      }),
      makeCategory({
        handle: 'cuidado-femenino',
        title: 'Cuidado Femenino',
        accent: 'accent-2',
        icon: 'heart',
      }),
    ];
    const products = [
      makeProduct({
        handle: 'creatina-monohidratada',
        collectionHandles: ['creatinas'],
      }),
    ];
    expect(
      categoryTiles(['cuidado-femenino', 'creatinas'], categories, products),
    ).toEqual([
      {
        handle: 'cuidado-femenino',
        title: 'Cuidado Femenino',
        count: 0,
        accent: 'accent-2',
        icon: 'heart',
        href: '/tienda/cuidado-femenino/',
      },
      {
        handle: 'creatinas',
        title: 'Creatinas',
        count: 1,
        accent: 'default',
        icon: 'bolt',
        href: '/tienda/creatinas/',
      },
    ]);
  });

  it('counts a product in every category it is listed in', () => {
    const categories = [makeCategory({ handle: 'proteinas' })];
    const products = [
      makeProduct({
        handle: 'a',
        collectionHandles: ['proteinas', 'creatinas'],
      }),
      makeProduct({ handle: 'b', collectionHandles: ['proteinas'] }),
      makeProduct({ handle: 'c', collectionHandles: ['creatinas'] }),
    ];
    expect(categoryTiles(['proteinas'], categories, products)[0]?.count).toBe(
      2,
    );
  });

  it('falls back to the default accent and the leaf icon when the category sets neither', () => {
    const categories = [makeCategory({ handle: 'fibras' })];
    expect(categoryTiles(['fibras'], categories, [])).toEqual([
      {
        handle: 'fibras',
        title: 'fibras',
        count: 0,
        accent: 'default',
        icon: 'leaf',
        href: '/tienda/fibras/',
      },
    ]);
  });

  it('names the handle that matches no category, and the file to add', () => {
    const categories = [makeCategory({ handle: 'proteinas' })];
    expect(() => categoryTiles(['proteinas', 'nope'], categories, [])).toThrow(
      'home.yaml: no category with the handle "nope". Check the handle or add src/content/categories/nope.yaml.',
    );
  });

  it('does not find an inherited property as a category', () => {
    expect(() => categoryTiles(['constructor'], [], [])).toThrow(
      'no category with the handle "constructor"',
    );
  });
});

describe('comboProducts', () => {
  it('keeps only the combos, in the order given, and drops the rest', () => {
    const products = [
      makeProduct({ handle: 'a', isCombo: true }),
      makeProduct({ handle: 'b' }),
      makeProduct({ handle: 'c', isCombo: false }),
      makeProduct({ handle: 'd', isCombo: true }),
    ];
    expect(comboProducts(products).map((p) => p.handle)).toEqual(['a', 'd']);
  });

  it('shows at most three, the first three in catalog order', () => {
    const products = Array.from({ length: 4 }, (_, index) =>
      makeProduct({ handle: `c${index + 1}`, isCombo: true }),
    );
    expect(comboProducts(products).map((p) => p.handle)).toEqual([
      'c1',
      'c2',
      'c3',
    ]);
  });

  it('returns nothing when no product is a combo', () => {
    expect(comboProducts([makeProduct({ handle: 'a' })])).toEqual([]);
  });
});

describe('featuredProducts', () => {
  it('keeps only the products flagged as featured, in catalog order', () => {
    const products = [
      makeProduct({ handle: 'a', featured: true }),
      makeProduct({ handle: 'b' }),
      makeProduct({ handle: 'c', featured: false }),
      makeProduct({ handle: 'd', featured: true }),
    ];
    expect(featuredProducts(products).map((p) => p.handle)).toEqual(['a', 'd']);
  });

  it('shows at most eight, the first in catalog order', () => {
    const products = Array.from({ length: 9 }, (_, index) =>
      makeProduct({ handle: `p${index + 1}`, featured: true }),
    );
    expect(featuredProducts(products).map((p) => p.handle)).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
      'p6',
      'p7',
      'p8',
    ]);
  });

  it('is empty when no product is featured', () => {
    expect(featuredProducts([makeProduct({ handle: 'a' })])).toEqual([]);
  });
});

describe('heroProduct', () => {
  it('returns the product of the handle', () => {
    const products = [makeProduct({ handle: 'whey-protein' })];
    expect(heroProduct(products, 'whey-protein')).toBe(products[0]);
  });

  it.each([undefined, ''])('is undefined when the handle is %j', (handle) => {
    expect(heroProduct([makeProduct({ handle: 'a' })], handle)).toBeUndefined();
  });

  it('names the handle that matches no product, and the file to add', () => {
    expect(() => heroProduct([], 'whey-protein')).toThrow(
      'home.yaml: no product with the handle "whey-protein". Check the handle or add src/content/products/whey-protein.md.',
    );
  });
});

describe('heroPackshots', () => {
  it('returns the products of the handles, in the order of the handles', () => {
    const products = [
      makeProduct({ handle: 'whey-protein' }),
      makeProduct({ handle: 'omega-3' }),
    ];
    expect(heroPackshots(products, ['omega-3', 'whey-protein'])).toEqual([
      products[1],
      products[0],
    ]);
  });

  it.each([undefined, []])('is empty when the handles are %j', (handles) => {
    expect(heroPackshots([makeProduct({ handle: 'a' })], handles)).toEqual([]);
  });

  it('names the handle that matches no product, and the file to add', () => {
    expect(() => heroPackshots([], ['omega-3'])).toThrow(
      'home.yaml: no product with the handle "omega-3". Check the handle or add src/content/products/omega-3.md.',
    );
  });
});

describe('buildImage', () => {
  it('returns the metadata of a local image', () => {
    const meta = {
      src: '/_astro/hero.jpg',
      width: 1920,
      height: 1080,
      format: 'jpg',
    };
    expect(buildImage(meta)).toBe(meta);
  });

  it('returns undefined for a plain URL', () => {
    expect(buildImage('https://example.com/hero.jpg')).toBeUndefined();
  });

  it('returns undefined when the metadata lacks its format', () => {
    const withoutFormat = {
      src: '/_astro/hero.jpg',
      width: 1920,
      height: 1080,
    };
    expect(buildImage(withoutFormat)).toBeUndefined();
  });

  it.each([
    ['width', { width: '1920' }],
    ['height', { height: '1080' }],
    ['format', { format: 3 }],
  ])(
    'returns undefined when the %s is not the right type',
    (_field, change) => {
      const meta = {
        src: '/_astro/hero.jpg',
        width: 1920,
        height: 1080,
        format: 'jpg',
        ...change,
      };
      expect(buildImage(meta)).toBeUndefined();
    },
  );

  it.each([
    ['width', { height: 1080, format: 'jpg' }],
    ['height', { width: 1920, format: 'jpg' }],
    ['width and height', { format: 'jpg' }],
  ])('returns undefined when the metadata lacks the %s', (_field, rest) => {
    const meta = { src: '/_astro/hero.jpg', ...rest };
    expect(buildImage(meta)).toBeUndefined();
  });
});
