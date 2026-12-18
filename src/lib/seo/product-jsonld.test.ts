import { describe, expect, it } from 'vitest';
import type { Product, ProductVariant } from '../commerce/types';
import { productJsonLd, serializeJsonLd } from './product-jsonld';

const PAGE = new URL('https://tienda.example/producto/fibra-6-en-1/');

function makeVariant(overrides: Partial<ProductVariant> = {}): ProductVariant {
  return {
    id: 'v-naranja',
    sku: 'FIB-001',
    title: 'Naranja',
    price: { amount: 24.5, currency: 'USD' },
    available: true,
    ...overrides,
  };
}

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'fibra-6-en-1',
    handle: 'fibra-6-en-1',
    title: 'Fibra 6 en 1',
    sku: 'FIB',
    description: 'Fibra para el tránsito.',
    images: [{ src: '/_astro/fibra.abc.webp', alt: 'Fibra' }],
    price: { amount: 24.5, currency: 'USD' },
    variants: [makeVariant()],
    tags: [],
    collectionHandles: ['fibras'],
    brand: 'BioFitPro',
    ...overrides,
  };
}

describe('productJsonLd', () => {
  it('describes a product with its brand, its image as an address and one offer', () => {
    expect(productJsonLd(makeProduct(), PAGE)).toStrictEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Fibra 6 en 1',
      description: 'Fibra para el tránsito.',
      sku: 'FIB',
      url: 'https://tienda.example/producto/fibra-6-en-1/',
      image: ['https://tienda.example/_astro/fibra.abc.webp'],
      brand: { '@type': 'Brand', name: 'BioFitPro' },
      offers: [
        {
          '@type': 'Offer',
          sku: 'FIB-001',
          name: 'Naranja',
          url: 'https://tienda.example/producto/fibra-6-en-1/',
          price: '24.50',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
      ],
    });
  });

  it('leaves out the brand when the product has none', () => {
    expect(
      productJsonLd(makeProduct({ brand: undefined }), PAGE),
    ).not.toHaveProperty('brand');
  });

  it('gives one offer per variant, in stock or out of stock, with two decimals', () => {
    const variants = [
      makeVariant({
        id: 'a',
        sku: 'FIB-001',
        title: 'Naranja',
        price: { amount: 12.5, currency: 'USD' },
      }),
      makeVariant({
        id: 'b',
        sku: 'FIB-002',
        title: 'Limón',
        price: { amount: 45, currency: 'USD' },
        available: false,
      }),
    ];
    const offers = productJsonLd(makeProduct({ variants }), PAGE).offers;
    expect(offers).toStrictEqual([
      {
        '@type': 'Offer',
        sku: 'FIB-001',
        name: 'Naranja',
        url: 'https://tienda.example/producto/fibra-6-en-1/',
        price: '12.50',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
      {
        '@type': 'Offer',
        sku: 'FIB-002',
        name: 'Limón',
        url: 'https://tienda.example/producto/fibra-6-en-1/',
        price: '45.00',
        priceCurrency: 'USD',
        availability: 'https://schema.org/OutOfStock',
      },
    ]);
  });

  it('omits offers when the product has no variants, so none is claimed', () => {
    expect(
      productJsonLd(makeProduct({ variants: [] }), PAGE),
    ).not.toHaveProperty('offers');
  });

  it('resolves a relative image path against the page and keeps an absolute address', () => {
    const images = [
      { src: 'https://cdn.example/a.jpg', alt: 'A' },
      { src: '/img/b.webp', alt: 'B' },
    ];
    expect(productJsonLd(makeProduct({ images }), PAGE).image).toStrictEqual([
      'https://cdn.example/a.jpg',
      'https://tienda.example/img/b.webp',
    ]);
  });

  it('leaves out the description when the product has none', () => {
    expect(
      productJsonLd(makeProduct({ description: '' }), PAGE),
    ).not.toHaveProperty('description');
  });

  it('keeps the product name as written, placeholders included', () => {
    expect(
      productJsonLd(makeProduct({ title: 'Shake {store}' }), PAGE).name,
    ).toBe('Shake {store}');
  });
});

describe('serializeJsonLd', () => {
  it('writes the JSON unchanged when no character needs escaping', () => {
    const data = productJsonLd(makeProduct(), PAGE);
    expect(serializeJsonLd(data)).toBe(JSON.stringify(data));
  });

  it('escapes the characters that could close the script element, and reads back to the same value', () => {
    const data = productJsonLd(
      makeProduct({ title: 'Fibra </script><b>&' }),
      PAGE,
    );
    const text = serializeJsonLd(data);
    expect(text).not.toContain('</script');
    expect(text).toContain(
      '"name":"Fibra \\u003c/script\\u003e\\u003cb\\u003e\\u0026"',
    );
    expect(JSON.parse(text)).toStrictEqual(data);
  });
});
