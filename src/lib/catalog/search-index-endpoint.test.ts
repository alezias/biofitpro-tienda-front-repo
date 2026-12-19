import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { APIContext } from 'astro';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../pages/search-index.json';
import type { Collection, Product } from '../commerce/types';
import { SEARCH_THUMBNAIL_WIDTH } from './search';

const { listCollections, listProducts, getImage } = vi.hoisted(() => ({
  listCollections: vi.fn(),
  listProducts: vi.fn(),
  getImage: vi.fn(),
}));
vi.mock('../commerce', () => ({ commerce: { listCollections, listProducts } }));
vi.mock('astro:assets', () => ({ getImage }));

const usd = (amount: number) => ({ amount, currency: 'USD' });

/** A local photo, as the content provider gives it: the build data of the file under `source`. */
const localImage = (name: string) => ({
  src: `/@fs/src/assets/products/${name}.webp`,
  alt: name,
  source: {
    src: `/@fs/src/assets/products/${name}.webp`,
    width: 800,
    height: 800,
    format: 'webp' as const,
  },
});

const makeProduct = (handle: string, over: Partial<Product> = {}): Product => {
  const price = over.price ?? usd(10);
  return {
    id: handle,
    handle,
    title: handle,
    sku: `SKU-${handle}`,
    description: 'never indexed',
    images: [],
    price,
    variants: [
      { id: handle, sku: handle, title: 'Default', price, available: true },
    ],
    tags: [],
    collectionHandles: [],
    ...over,
  };
};

const context = {} as unknown as APIContext;

beforeEach(() => {
  listCollections.mockReset();
  listProducts.mockReset();
  getImage.mockReset();
  getImage.mockImplementation(async ({ src }: { src: { src: string } }) => ({
    src: `/_astro/${src.src.split('/').pop()?.replace('.webp', '')}.hash.webp`,
  }));
});

describe('search-index.json endpoint', () => {
  it('answers 200 with compact JSON, in the order of the catalog', async () => {
    listCollections.mockResolvedValue([
      { handle: 'proteinas', title: 'Proteínas' },
      { handle: 'fibras', title: 'Fibras' },
    ]);
    listProducts.mockResolvedValue([
      makeProduct('whey-gold', {
        title: 'Whey Gold',
        brand: 'Herbalmax',
        tags: ['vegano'],
        collectionHandles: ['proteinas', 'fibras'],
        price: usd(15),
        images: [localImage('whey-gold')],
      }),
      makeProduct('fibra', { title: 'Fibra', collectionHandles: ['fibras'] }),
    ]);
    const res = await GET(context);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe(
      'application/json; charset=utf-8',
    );
    expect(await res.text()).toBe(
      '{"entries":[' +
        '{"handle":"whey-gold","title":"Whey Gold","brand":"Herbalmax","categories":["Proteínas","Fibras"],"tags":["vegano"],"price":"$15.00","priceIsFrom":false,"url":"/producto/whey-gold/","image":"/_astro/whey-gold.hash.webp"},' +
        '{"handle":"fibra","title":"Fibra","brand":null,"categories":["Fibras"],"tags":[],"price":"$10.00","priceIsFrom":false,"url":"/producto/fibra/","image":null}' +
        ']}',
    );
  });

  it('asks for a 112 px WebP of the first photo of a local image, once per product', async () => {
    listCollections.mockResolvedValue([]);
    const first = localImage('first');
    const second = localImage('second');
    listProducts.mockResolvedValue([
      makeProduct('a', { images: [first, second] }),
      makeProduct('b', { images: [second] }),
    ]);
    await GET(context);
    expect(getImage).toHaveBeenCalledTimes(2);
    expect(getImage).toHaveBeenNthCalledWith(1, {
      src: first.source,
      width: 112,
      format: 'webp',
    });
    expect(getImage).toHaveBeenNthCalledWith(2, {
      src: second.source,
      width: 112,
      format: 'webp',
    });
    expect(SEARCH_THUMBNAIL_WIDTH).toBe(112);
  });

  it('matches each thumbnail to its own product whatever order the images resolve in', async () => {
    listCollections.mockResolvedValue([]);
    listProducts.mockResolvedValue([
      makeProduct('slow', { images: [localImage('slow')] }),
      makeProduct('fast', { images: [localImage('fast')] }),
    ]);
    getImage.mockImplementation(async ({ src }: { src: { src: string } }) => {
      if (src.src.includes('slow')) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      return {
        src: `/_astro/${src.src.includes('slow') ? 'slow' : 'fast'}.webp`,
      };
    });
    const body = JSON.parse(await (await GET(context)).text()) as {
      entries: { handle: string; image: string }[];
    };
    expect(body.entries.map(({ handle, image }) => [handle, image])).toEqual([
      ['slow', '/_astro/slow.webp'],
      ['fast', '/_astro/fast.webp'],
    ]);
  });

  it('keeps the address of a remote photo as it is, without resizing it', async () => {
    listCollections.mockResolvedValue([]);
    listProducts.mockResolvedValue([
      makeProduct('remote', {
        images: [{ src: 'https://cdn.example/remote.jpg', alt: 'remote' }],
      }),
    ]);
    const body = JSON.parse(await (await GET(context)).text()) as {
      entries: { image: string | null }[];
    };
    expect(body.entries[0]?.image).toBe('https://cdn.example/remote.jpg');
    expect(getImage).not.toHaveBeenCalled();
  });

  it('gives null for a product without a photo and does not resize anything', async () => {
    listCollections.mockResolvedValue([]);
    listProducts.mockResolvedValue([makeProduct('bare')]);
    const body = JSON.parse(await (await GET(context)).text()) as {
      entries: { image: string | null }[];
    };
    expect(body.entries[0]?.image).toBeNull();
    expect(getImage).not.toHaveBeenCalled();
  });

  it('answers an empty list for an empty catalog', async () => {
    listCollections.mockResolvedValue([]);
    listProducts.mockResolvedValue([]);
    const res = await GET(context);
    expect(await res.text()).toBe('{"entries":[]}');
    expect(listCollections).toHaveBeenCalledTimes(1);
    expect(listProducts).toHaveBeenCalledTimes(1);
  });

  it('fails instead of writing a partial index when the catalog cannot be read', async () => {
    listCollections.mockResolvedValue([]);
    listProducts.mockRejectedValue(new Error('Catalog unavailable'));
    await expect(GET(context)).rejects.toThrow(
      new Error('Catalog unavailable'),
    );
  });

  it('fails instead of writing a partial index when an image cannot be resized', async () => {
    listCollections.mockResolvedValue([]);
    listProducts.mockResolvedValue([
      makeProduct('a', { images: [localImage('a')] }),
    ]);
    getImage.mockRejectedValue(new Error('Image unavailable'));
    await expect(GET(context)).rejects.toThrow(new Error('Image unavailable'));
  });
});

/** The front matter of a product file and the title of a category file, read from the real content. */
function readRealCatalog(): { products: Product[]; collections: Collection[] } {
  const folder = (name: string) =>
    fileURLToPath(new URL(`../../content/${name}/`, import.meta.url));
  const collections = readdirSync(folder('categories'))
    .filter((file) => file.endsWith('.yaml'))
    .map((file) => {
      const data = load(
        readFileSync(`${folder('categories')}${file}`, 'utf8'),
      ) as { title: string };
      return {
        id: file,
        handle: file.replace('.yaml', ''),
        title: data.title,
        description: '',
      };
    });
  const products = readdirSync(folder('products'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const text = readFileSync(`${folder('products')}${file}`, 'utf8');
      const data = load(text.split('---')[1] ?? '') as {
        title: string;
        brand?: string;
        tags?: string[];
        categories: string[];
        images: { src: string; alt: string }[];
        variants: {
          id: string;
          sku: string;
          title: string;
          price: { amount: number };
        }[];
      };
      const handle = file.replace('.md', '');
      const amounts = data.variants.map((variant) => variant.price.amount);
      return makeProduct(handle, {
        title: data.title,
        brand: data.brand,
        tags: data.tags ?? [],
        collectionHandles: data.categories,
        price: usd(Math.min(...amounts)),
        variants: data.variants.map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          title: variant.title,
          price: usd(variant.price.amount),
          available: true,
        })),
        images: data.images.length > 0 ? [localImage(handle)] : [],
      });
    });
  return { products, collections };
}

describe('search-index.json for the real catalog', () => {
  it('lists every product once, within the size budget, with the shape pinned', async () => {
    const { products, collections } = readRealCatalog();
    listCollections.mockResolvedValue(collections);
    listProducts.mockResolvedValue(products);
    // The names Astro gives resized files: the name, a content hash, then the extension.
    getImage.mockImplementation(async ({ src }: { src: { src: string } }) => ({
      src: `/_astro/${src.src.split('/').pop()?.replace('.webp', '')}.Dk3x9Qa1_Z1b2c3.webp`,
    }));
    const text = await (await GET(context)).text();
    const body = JSON.parse(text) as { entries: Record<string, unknown>[] };

    expect(products.length).toBe(108);
    expect(body.entries).toHaveLength(108);
    expect(body.entries.map((entry) => entry.handle)).toEqual(
      products.map((product) => product.handle),
    );
    // 45 KB is the budget: the real build writes about the same size (see the pull request).
    expect(Buffer.byteLength(text)).toBeLessThan(45_000);
    for (const entry of body.entries) {
      expect(Object.keys(entry)).toEqual([
        'handle',
        'title',
        'brand',
        'categories',
        'tags',
        'price',
        'priceIsFrom',
        'url',
        'image',
      ]);
    }
    expect(
      body.entries.find((e) => e.handle === 'aceite-de-coco-capsulas'),
    ).toEqual({
      handle: 'aceite-de-coco-capsulas',
      title: 'Aceite de Coco Cápsulas',
      brand: 'Herbalmax',
      categories: ['Suplementos y Vitaminas'],
      tags: [],
      price: '$20.00',
      priceIsFrom: false,
      url: '/producto/aceite-de-coco-capsulas/',
      image: '/_astro/aceite-de-coco-capsulas.Dk3x9Qa1_Z1b2c3.webp',
    });
  });
});
