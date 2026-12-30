import { beforeEach, describe, expect, it, vi } from 'vitest';

const getCollection = vi.fn();
const getEntry = vi.fn();
vi.mock('astro:content', () => ({ getCollection, getEntry }));

const {
  getCollectionByHandle,
  getProduct,
  listCollections,
  listProducts,
  lowestVariantPrice,
  toCollection,
  toProduct,
} = await import('./content');

const usd = (amount: number) => ({ amount, currency: 'USD' });
const productEntry = (
  id: string,
  over: Record<string, unknown> = {},
  body = '',
) =>
  ({
    id,
    body,
    rendered: undefined,
    data: {
      title: id,
      sku: `BFP-PRO-00${id.length}`,
      images: [{ src: { src: `/${id}.webp` }, alt: id }],
      price: usd(10),
      variants: [
        {
          id: 'v',
          sku: 's',
          title: 'Default',
          price: usd(10),
          available: true,
          extra: 1,
        },
      ],
      tags: [],
      categories: [{ collection: 'categories', id: 'proteinas' }, 'plain'],
      reviewNote: 'internal',
      catalogPage: 3,
      ...over,
    },
  }) as never;

beforeEach(() => {
  getCollection.mockReset();
  getEntry.mockReset();
});

describe('lowestVariantPrice', () => {
  const variant = (amount: number, available = true) => ({
    price: usd(amount),
    available,
  });

  it('is the price of the only variant', () => {
    expect(lowestVariantPrice([variant(12)])).toEqual(usd(12));
  });

  it('is the lowest of several variants', () => {
    expect(
      lowestVariantPrice([variant(20), variant(12.5), variant(15)]),
    ).toEqual(usd(12.5));
  });

  it('skips a cheaper variant that is not available', () => {
    expect(
      lowestVariantPrice([variant(8, false), variant(15), variant(12)]),
    ).toEqual(usd(12));
  });

  it('counts every variant when none is available', () => {
    expect(lowestVariantPrice([variant(20, false), variant(9, false)])).toEqual(
      usd(9),
    );
  });

  it('keeps the first of several equally cheap variants', () => {
    expect(
      lowestVariantPrice([
        { price: { amount: 10, currency: 'EUR' }, available: true },
        { price: { amount: 10, currency: 'USD' }, available: true },
      ]),
    ).toEqual({ amount: 10, currency: 'EUR' });
  });

  it('keeps the currency of the variant it takes', () => {
    expect(
      lowestVariantPrice([
        { price: { amount: 5, currency: 'EUR' }, available: true },
      ]),
    ).toEqual({ amount: 5, currency: 'EUR' });
  });

  it('refuses a product with no variant', () => {
    expect(() => lowestVariantPrice([])).toThrow(
      'A product needs at least one variant to have a price',
    );
  });
});

describe('toProduct', () => {
  it('takes the price of the lowest variant when the entry stores none', () => {
    const p = toProduct(
      productEntry('whey', {
        price: undefined,
        variants: [
          { id: 'a', sku: 'sa', title: 'M', price: usd(20), available: true },
          { id: 'b', sku: 'sb', title: 'L', price: usd(14), available: true },
        ],
      }),
    );
    expect(p.price).toEqual(usd(14));
  });

  it('fills the codes a minimal product leaves empty, by its file name', () => {
    const p = toProduct(
      productEntry('te-verde', {
        sku: undefined,
        variants: [{ price: usd(7), available: true }],
      }),
    );
    expect(p.sku).toBe('te-verde');
    expect(p.variants).toEqual([
      {
        id: 'te-verde',
        sku: 'te-verde',
        title: 'Default',
        price: usd(7),
        available: true,
        idFilled: true,
      },
    ]);
  });

  it('keeps a price the source stores, as Shopify does', () => {
    const p = toProduct(productEntry('whey', { price: usd(9) }));
    expect(p.price).toEqual(usd(9));
  });

  it('maps the entry and leaves the internal fields out', () => {
    const p = toProduct(productEntry('whey'));
    expect(p).toMatchObject({
      id: 'whey',
      handle: 'whey',
      collectionHandles: ['proteinas', 'plain'],
      images: [{ src: '/whey.webp', alt: 'whey' }],
    });
    expect(JSON.stringify(p)).not.toContain('internal');
    expect(p.variants[0]).not.toHaveProperty('extra');
  });

  it('uses an explicit id, a string image source and the description field', () => {
    const p = toProduct(
      productEntry('x', {
        id: 'custom',
        description: 'Given',
        images: [{ src: '/s.webp', alt: '' }],
      }),
    );
    expect(p.id).toBe('custom');
    expect(p.description).toBe('Given');
    expect(p.images[0]?.src).toBe('/s.webp');
  });

  it('keeps the build-time image of a local file as the source, and not a path without build data', () => {
    const meta = {
      src: '/_astro/whey.webp',
      width: 800,
      height: 800,
      format: 'webp',
    };
    const local = toProduct(
      productEntry('whey', { images: [{ src: meta, alt: 'whey' }] }),
    );
    const remote = toProduct(
      productEntry('x', {
        images: [{ src: 'https://cdn.example/x.webp', alt: 'x' }],
      }),
    );
    const bare = toProduct(
      productEntry('y', {
        images: [{ src: { src: '/_astro/y.webp' }, alt: 'y' }],
      }),
    );
    expect(local.images).toEqual([
      { src: '/_astro/whey.webp', alt: 'whey', source: meta },
    ]);
    expect(remote.images).toEqual([
      { src: 'https://cdn.example/x.webp', alt: 'x' },
    ]);
    expect(bare.images).toEqual([{ src: '/_astro/y.webp', alt: 'y' }]);
  });

  it.each([
    ['has no width', { height: 800, format: 'webp' }],
    ['has a width that is text', { width: '800', height: 800, format: 'webp' }],
    ['has no height', { width: 800, format: 'webp' }],
    [
      'has a height that is text',
      { width: 800, height: '800', format: 'webp' },
    ],
    ['has no format', { width: 800, height: 800 }],
    ['has a format that is a number', { width: 800, height: 800, format: 2 }],
  ])('takes a local image that %s for a bare path', (_label, meta) => {
    const p = toProduct(
      productEntry('whey', {
        images: [{ src: { src: '/_astro/whey.webp', ...meta }, alt: 'whey' }],
      }),
    );
    expect(p.images).toEqual([{ src: '/_astro/whey.webp', alt: 'whey' }]);
  });

  it('drops blank items from the text lists, as a form leaves them', () => {
    const p = toProduct(
      productEntry('x', {
        tags: ['vegano', '', '  '],
        categories: ['', { collection: 'categories', id: 'proteinas' }, ' '],
        benefits: ['', 'Energía', ' \t', 'Fuerza'],
        includes: [' ', 'Whey'],
      }),
    );
    expect(p.tags).toEqual(['vegano']);
    expect(p.collectionHandles).toEqual(['proteinas']);
    expect(p.benefits).toEqual(['Energía', 'Fuerza']);
    expect(p.includes).toEqual(['Whey']);
  });

  it('keeps an item with text around spaces as it is', () => {
    const p = toProduct(productEntry('x', { benefits: [' a b '] }));
    expect(p.benefits).toEqual([' a b ']);
  });

  it('reads no description from an entry without a body', () => {
    const entry = productEntry('x') as { body?: string };
    delete entry.body;
    expect(toProduct(entry as never).description).toBe('');
  });

  it('drops an image with empty alt text, and keeps the text of a link to a long address', () => {
    const p = toProduct(
      productEntry('x', {}, '![](i.png) [link](https://example.com/a) texto'),
    );
    expect(p.description).toBe('link texto');
  });

  it('derives plain text from the Markdown body', () => {
    const p = toProduct(
      productEntry(
        'x',
        {},
        '# Hola **mundo**\n\n![a](i.png) [link](u) <b>b</b>',
      ),
    );
    expect(p.description).toBe('Hola mundo link b');
  });

  it('prefers descriptionHtml, then the rendered body', () => {
    expect(
      toProduct(productEntry('x', { descriptionHtml: '<p>a</p>' }))
        .descriptionHtml,
    ).toBe('<p>a</p>');
    const entry = productEntry('x') as { rendered?: unknown };
    entry.rendered = { html: '<p>r</p>' };
    expect(toProduct(entry as never).descriptionHtml).toBe('<p>r</p>');
  });

  it('maps the catalog fields', () => {
    const {
      brand,
      size,
      servings,
      benefits,
      includes,
      isCombo,
      promo,
      variantKind,
    } = toProduct(
      productEntry('whey', {
        brand: 'Monverd',
        size: '4 lb',
        servings: 30,
        benefits: ['Energía'],
        includes: ['Gomitas', 'Cápsulas'],
        isCombo: true,
        promo: '3 x $50.00',
        variantKind: 'option',
      }),
    );
    expect({
      brand,
      size,
      servings,
      benefits,
      includes,
      isCombo,
      promo,
      variantKind,
    }).toEqual({
      brand: 'Monverd',
      size: '4 lb',
      servings: 30,
      benefits: ['Energía'],
      includes: ['Gomitas', 'Cápsulas'],
      isCombo: true,
      promo: '3 x $50.00',
      variantKind: 'option',
    });
  });

  it('treats an empty brand, size or promo as unset', () => {
    const p = toProduct(productEntry('x', { brand: '', size: '', promo: '' }));
    expect({ brand: p.brand, size: p.size, promo: p.promo }).toEqual({
      brand: undefined,
      size: undefined,
      promo: undefined,
    });
  });
});

describe('toCollection', () => {
  it('maps a category with and without image', () => {
    const entry = (data: object) =>
      ({
        id: 'proteinas',
        data: { title: 'P', description: 'd', ...data },
      }) as never;
    expect(toCollection(entry({}))).toEqual({
      id: 'proteinas',
      handle: 'proteinas',
      title: 'P',
      description: 'd',
      image: undefined,
    });
    expect(
      toCollection(entry({ image: { src: { src: '/c.webp' }, alt: 'c' } }))
        .image,
    ).toEqual({ src: '/c.webp', alt: 'c' });
  });

  it('maps the accent, icon and order of a category', () => {
    const c = toCollection({
      id: 'vitaminas-para-ninos',
      data: {
        title: 'Vitaminas para Niños',
        description: 'd',
        accent: 'accent-1',
        icon: 'smile',
        order: 9,
      },
    } as never);
    expect(c).toEqual({
      id: 'vitaminas-para-ninos',
      handle: 'vitaminas-para-ninos',
      title: 'Vitaminas para Niños',
      description: 'd',
      image: undefined,
      accent: 'accent-1',
      icon: 'smile',
      order: 9,
    });
  });
});

describe('listing', () => {
  const entries = () => [
    productEntry('b', { order: 2 }),
    productEntry('a', { order: 2 }),
    productEntry('c', { order: 1 }),
    productEntry('z', { categories: [] }),
  ];

  it('orders by `order`, then by id, unordered first', async () => {
    getCollection.mockResolvedValue(entries());
    expect((await listProducts()).map((p) => p.handle)).toEqual([
      'z',
      'c',
      'a',
      'b',
    ]);
  });

  it('puts an unordered product before an ordered one, whichever comes first', async () => {
    getCollection.mockResolvedValue([
      productEntry('z'),
      productEntry('a', { order: 1 }),
    ]);
    expect((await listProducts()).map((p) => p.handle)).toEqual(['z', 'a']);
    getCollection.mockResolvedValue([
      productEntry('a', { order: 1 }),
      productEntry('z'),
    ]);
    expect((await listProducts()).map((p) => p.handle)).toEqual(['z', 'a']);
  });

  it('lists several unordered products first, by file name', async () => {
    getCollection.mockResolvedValue([
      productEntry('d'),
      productEntry('a', { order: 5 }),
      productEntry('c'),
      productEntry('b'),
    ]);
    expect((await listProducts()).map((p) => p.handle)).toEqual([
      'b',
      'c',
      'd',
      'a',
    ]);
  });

  it('compares file names by character, not by locale', async () => {
    getCollection.mockResolvedValue([
      productEntry('alfa'),
      productEntry('Zeta'),
    ]);
    expect((await listProducts()).map((p) => p.handle)).toEqual([
      'Zeta',
      'alfa',
    ]);
    getCollection.mockResolvedValue([
      productEntry('a', { order: 1 }),
      productEntry('B', { order: 1 }),
    ]);
    expect((await listProducts()).map((p) => p.handle)).toEqual(['B', 'a']);
  });

  it('lists the categories by `order`, unordered last, then by file name', async () => {
    const cat = (id: string, order?: number) =>
      ({ id, data: { title: id, description: '', order } }) as never;
    getCollection.mockResolvedValue([
      cat('b'),
      cat('a', 2),
      cat('c', 1),
      cat('d'),
    ]);
    expect((await listCollections()).map((c) => c.handle)).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('filters by collection and limits', async () => {
    getCollection.mockResolvedValue(entries());
    expect(
      (await listProducts({ collection: 'proteinas' })).map((p) => p.handle),
    ).toEqual(['c', 'a', 'b']);
    getCollection.mockResolvedValue(entries());
    expect(await listProducts({ limit: 2 })).toHaveLength(2);
  });

  it('gets one product, or null', async () => {
    getEntry.mockResolvedValueOnce(productEntry('whey'));
    expect((await getProduct('whey'))?.handle).toBe('whey');
    expect(getEntry).toHaveBeenCalledWith('products', 'whey');
    getEntry.mockResolvedValueOnce(undefined);
    expect(await getProduct('nope')).toBeNull();
  });

  it('lists and gets categories', async () => {
    const cat = (id: string, order?: number) =>
      ({ id, data: { title: id, description: '', order } }) as never;
    getCollection.mockResolvedValue([cat('b', 2), cat('a', 1)]);
    expect((await listCollections()).map((c) => c.handle)).toEqual(['a', 'b']);
    expect(getCollection).toHaveBeenCalledWith('categories');
    getEntry.mockResolvedValueOnce(cat('a', 1));
    expect((await getCollectionByHandle('a'))?.handle).toBe('a');
    expect(getEntry).toHaveBeenCalledWith('categories', 'a');
    getEntry.mockResolvedValueOnce(undefined);
    expect(await getCollectionByHandle('x')).toBeNull();
  });
});

describe('a hidden product', () => {
  const catalog = () => [
    productEntry('shown', { draft: false }),
    productEntry('hidden', { draft: true, order: 1 }),
  ];

  it('is in no list unless the hidden ones are asked for', async () => {
    getCollection.mockImplementation(async () => catalog());
    const handles = async (opts?: Parameters<typeof listProducts>[0]) =>
      (await listProducts(opts)).map((p) => p.handle);
    expect(await handles()).toEqual(['shown']);
    expect(await handles({ collection: 'proteinas' })).toEqual(['shown']);
    expect(await handles({ limit: 2 })).toEqual(['shown']);
    expect(await handles({ drafts: true })).toEqual(['shown', 'hidden']);
  });

  it('is not read by name unless the hidden ones are asked for', async () => {
    getEntry.mockResolvedValue(productEntry('hidden', { draft: true }));
    expect(await getProduct('hidden')).toBeNull();
    expect((await getProduct('hidden', { drafts: true }))?.draft).toBe(true);
  });

  it('leaves a shown product without the mark', () => {
    expect(
      toProduct(productEntry('shown', { draft: false })),
    ).not.toHaveProperty('draft');
  });
});

describe('a hidden category', () => {
  const cat = (id: string, draft?: boolean) =>
    ({ id, data: { title: id, description: '', draft } }) as never;

  it('is in no list, and is not read by name, unless the hidden ones are asked for', async () => {
    getCollection.mockResolvedValue([cat('shown'), cat('hidden', true)]);
    expect((await listCollections()).map((c) => c.handle)).toEqual(['shown']);
    expect(
      (await listCollections({ drafts: true })).map((c) => c.handle),
    ).toEqual(['hidden', 'shown']);
    getEntry.mockResolvedValue(cat('hidden', true));
    expect(await getCollectionByHandle('hidden')).toBeNull();
    expect(
      (await getCollectionByHandle('hidden', { drafts: true }))?.draft,
    ).toBe(true);
  });

  it('leaves a shown category without the mark', () => {
    expect(toCollection(cat('shown', false))).not.toHaveProperty('draft');
  });
});
