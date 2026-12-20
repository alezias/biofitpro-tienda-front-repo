import { afterEach, describe, expect, it, vi } from 'vitest';

const getCollection = vi.fn();
const getEntry = vi.fn();
vi.mock('astro:content', () => ({ getCollection, getEntry }));

// Entries shaped like the content collections, with only the fields the content provider reads.
function productEntry(id: string, title: string) {
  return {
    id,
    body: '',
    data: {
      title,
      sku: `SKU-${id}`,
      images: [{ src: `/${id}.webp`, alt: title }],
      price: { amount: 10, currency: 'USD' },
      variants: [],
      tags: [],
      categories: [],
    },
  } as never;
}

function categoryEntry(id: string, title: string) {
  return { id, data: { title, description: `${title} description` } } as never;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  getCollection.mockReset();
  getEntry.mockReset();
});

async function load(env: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv('COMMERCE_PROVIDER', env.COMMERCE_PROVIDER ?? '');
  vi.stubEnv('CHECKOUT_PROVIDER', env.CHECKOUT_PROVIDER ?? '');
  return import('./index');
}

describe('commerce provider', () => {
  it('uses WhatsApp checkout by default', async () => {
    const m = await load({});
    expect(m.checkoutProvider).toBe('whatsapp');
  });

  it('reports checkout none when it is set', async () => {
    const m = await load({ CHECKOUT_PROVIDER: 'none' });
    expect(m.checkoutProvider).toBe('none');
  });

  it('reports shopify checkout when it is set', async () => {
    const m = await load({
      COMMERCE_PROVIDER: 'shopify',
      CHECKOUT_PROVIDER: 'shopify',
    });
    expect(m.checkoutProvider).toBe('shopify');
  });

  it('has no checkout URL: checkout runs in the browser', async () => {
    const m = await load({});
    expect(Object.keys(m.commerce).sort()).toEqual([
      'getCollection',
      'getProduct',
      'listCollections',
      'listProducts',
    ]);
  });

  it('gives each method its data from the matching content collection', async () => {
    const whey = productEntry('whey', 'Whey');
    const creatine = productEntry('creatine', 'Creatine');
    const proteinas = categoryEntry('proteinas', 'Proteínas');
    getCollection.mockImplementation(async (name: string) =>
      name === 'products' ? [whey, creatine] : [proteinas],
    );
    getEntry.mockImplementation(async (name: string, id: string) => {
      if (name === 'products') return id === 'whey' ? whey : undefined;
      return id === 'proteinas' ? proteinas : undefined;
    });
    const m = await load({});

    const products = await m.commerce.listProducts();
    expect(products.map((p) => p.handle)).toEqual(['creatine', 'whey']);
    expect(getCollection).toHaveBeenCalledWith('products');

    const limited = await m.commerce.listProducts({ limit: 1 });
    expect(limited.map((p) => p.handle)).toEqual(['creatine']);

    const wheyPage = await m.commerce.getProduct('whey');
    expect(wheyPage?.title).toBe('Whey');
    expect(getEntry).toHaveBeenCalledWith('products', 'whey');
    expect(await m.commerce.getProduct('proteinas')).toBeNull();

    const collections = await m.commerce.listCollections();
    expect(collections.map((c) => c.handle)).toEqual(['proteinas']);
    expect(getCollection).toHaveBeenCalledWith('categories');

    const collection = await m.commerce.getCollection('proteinas');
    expect(collection?.title).toBe('Proteínas');
    expect(getEntry).toHaveBeenCalledWith('categories', 'proteinas');
  });
});
