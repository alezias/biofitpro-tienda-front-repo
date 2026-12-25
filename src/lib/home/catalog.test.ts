import { describe, expect, it, vi } from 'vitest';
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

/** A reader by name over a list, as the commerce provider gives one. */
function reader<T extends { handle: string }>(items: readonly T[]) {
  return async (handle: string) =>
    items.find((item) => item.handle === handle) ?? null;
}

describe('categoryTiles', () => {
  it('returns the tiles in the order of the handles, with title, accent, icon and link', async () => {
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
      await categoryTiles(
        // A reference, as the local catalog parses it, and a plain handle.
        [{ collection: 'categories', id: 'cuidado-femenino' }, 'creatinas'],
        reader(categories),
        products,
      ),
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

  it('counts a product in every category it is listed in', async () => {
    const categories = [makeCategory({ handle: 'proteinas' })];
    const products = [
      makeProduct({
        handle: 'a',
        collectionHandles: ['proteinas', 'creatinas'],
      }),
      makeProduct({ handle: 'b', collectionHandles: ['proteinas'] }),
      makeProduct({ handle: 'c', collectionHandles: ['creatinas'] }),
    ];
    const [tile] = await categoryTiles(
      ['proteinas'],
      reader(categories),
      products,
    );
    expect(tile?.count).toBe(2);
  });

  it('falls back to the default accent and the leaf icon when the category sets neither', async () => {
    const categories = [makeCategory({ handle: 'fibras' })];
    expect(await categoryTiles(['fibras'], reader(categories), [])).toEqual([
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

  it('names the handle that matches no category, and the file to add', async () => {
    const categories = [makeCategory({ handle: 'proteinas' })];
    await expect(
      categoryTiles(['proteinas', 'nope'], reader(categories), []),
    ).rejects.toThrow(
      'home.yaml: no category with the handle "nope". Check the handle or add src/content/categories/nope.yaml.',
    );
  });

  it('does not find an inherited property as a category', async () => {
    await expect(
      categoryTiles(['constructor'], reader<Collection>([]), []),
    ).rejects.toThrow('no category with the handle "constructor"');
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
  it.each(['whey-protein', { collection: 'products', id: 'whey-protein' }])(
    'reads the product %j names',
    async (link) => {
      const products = [makeProduct({ handle: 'whey-protein' })];
      expect(await heroProduct(reader(products), link)).toBe(products[0]);
    },
  );

  it.each([undefined, ''])(
    'is undefined, and reads nothing, when the link is %j',
    async (link) => {
      const getProduct = vi.fn(async () => null);
      expect(await heroProduct(getProduct, link)).toBeUndefined();
      expect(getProduct).not.toHaveBeenCalled();
    },
  );

  it('names the handle that matches no product, and the file to add', async () => {
    await expect(
      heroProduct(reader<Product>([]), 'whey-protein'),
    ).rejects.toThrow(
      'home.yaml: no product with the handle "whey-protein". Check the handle or add src/content/products/whey-protein.md.',
    );
  });
});

describe('heroPackshots', () => {
  it('returns the products of the links, in the order of the links', async () => {
    const products = [
      makeProduct({ handle: 'whey-protein' }),
      makeProduct({ handle: 'omega-3' }),
    ];
    expect(
      await heroPackshots(reader(products), ['omega-3', 'whey-protein']),
    ).toEqual([products[1], products[0]]);
  });

  it.each([undefined, []])('is empty when the links are %j', async (links) => {
    expect(await heroPackshots(reader<Product>([]), links)).toEqual([]);
  });

  it('names the handle that matches no product, and the file to add', async () => {
    await expect(
      heroPackshots(reader<Product>([]), ['omega-3']),
    ).rejects.toThrow(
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
