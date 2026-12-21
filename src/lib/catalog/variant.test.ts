import { describe, expect, it } from 'vitest';
import type { Product } from '../commerce/types';
import {
  clampQuantity,
  defaultVariant,
  isDefaultVariant,
  type OrderProduct,
  type OrderVariant,
  orderProductOf,
  productCartLine,
  variantLabel,
} from './variant';

const makeVariant = (overrides: Partial<OrderVariant> = {}): OrderVariant => ({
  id: 'bfp-pro-001-choc',
  sku: 'BFP-PRO-001-CHOC',
  title: 'Chocolate',
  price: { amount: 45, currency: 'USD' },
  available: true,
  ...overrides,
});

const makeOrderProduct = (variants: OrderVariant[]): OrderProduct => ({
  handle: 'whey-protein',
  title: 'Whey Protein',
  sku: 'BFP-PRO-001',
  image: { src: '/img/whey.webp', alt: 'Whey' },
  variants,
});

describe('isDefaultVariant', () => {
  it.each(['', 'Default', 'Default Title', 'default title', '  DEFAULT  '])(
    'is true for %j',
    (title) => {
      expect(isDefaultVariant(title)).toBe(true);
    },
  );

  it.each(['Defaults', 'Default size', 'Sabor Default', 'Mango', 'Única'])(
    'is false for %j',
    (title) => {
      expect(isDefaultVariant(title)).toBe(false);
    },
  );
});

describe('variantLabel', () => {
  it('shows nothing for the default variant', () => {
    expect(variantLabel('Default Title')).toBe('');
  });

  it('shows any other variant title', () => {
    expect(variantLabel('Mango')).toBe('Mango');
  });
});

describe('defaultVariant', () => {
  it('starts on the first variant that can be bought', () => {
    const variants = [
      makeVariant({ id: 'a', available: false }),
      makeVariant({ id: 'b', available: true }),
      makeVariant({ id: 'c', available: true }),
    ];
    expect(defaultVariant(variants)?.id).toBe('b');
  });

  it('falls back to the first variant when none can be bought', () => {
    const variants = [
      makeVariant({ id: 'a', available: false }),
      makeVariant({ id: 'b', available: false }),
    ];
    expect(defaultVariant(variants)?.id).toBe('a');
  });

  it('is undefined without variants', () => {
    expect(defaultVariant([])).toBeUndefined();
  });
});

describe('clampQuantity', () => {
  it.each([
    [Number.NaN, 1],
    [Number.POSITIVE_INFINITY, 1],
    [Number.NEGATIVE_INFINITY, 1],
    [-5, 1],
    [0, 1],
    [0.9, 1],
    [1, 1],
    [2, 2],
    [2.7, 2],
    [98, 98],
    [99, 99],
    [100, 99],
    [5000, 99],
  ])('turns %p into %p', (value, expected) => {
    expect(clampQuantity(value)).toBe(expected);
  });
});

describe('orderProductOf', () => {
  it('keeps the product fields the order needs and drops the rest', () => {
    const product = {
      id: 'whey',
      handle: 'whey-protein',
      title: 'Whey Protein',
      sku: 'BFP-PRO-001',
      description: 'Texto',
      images: [{ src: '/img/whey.webp', alt: 'Whey', source: undefined }],
      price: { amount: 45, currency: 'USD' },
      variants: [
        {
          id: 'v1',
          sku: 'BFP-PRO-001-CHOC',
          title: 'Chocolate',
          price: { amount: 45, currency: 'USD' },
          available: true,
          extra: 'left out',
        },
      ],
      tags: [],
      collectionHandles: ['proteinas'],
    } as unknown as Product;
    expect(orderProductOf(product)).toEqual({
      handle: 'whey-protein',
      title: 'Whey Protein',
      sku: 'BFP-PRO-001',
      image: { src: '/img/whey.webp', alt: 'Whey' },
      variants: [
        {
          id: 'v1',
          sku: 'BFP-PRO-001-CHOC',
          title: 'Chocolate',
          price: { amount: 45, currency: 'USD' },
          available: true,
        },
      ],
    });
  });

  it('carries the size as printed, and none when the product has no size', () => {
    const base = {
      handle: 'x',
      title: 'X',
      sku: 'S',
      images: [],
      variants: [],
    };
    const sized = { ...base, size: '4 lb' } as unknown as Product;
    expect(orderProductOf(sized).size).toBe('4 lb');
    expect(orderProductOf(base as unknown as Product).size).toBeUndefined();
  });

  it('has no image when the product has none', () => {
    const product = {
      handle: 'x',
      title: 'X',
      sku: 'S',
      images: [],
      variants: [],
    } as unknown as Product;
    expect(orderProductOf(product).image).toBeUndefined();
  });
});

describe('productCartLine', () => {
  it('builds the cart line of the chosen variant', () => {
    const product = makeOrderProduct([makeVariant()]);
    expect(productCartLine(product, makeVariant(), 2)).toEqual({
      variantId: 'bfp-pro-001-choc',
      sku: 'BFP-PRO-001-CHOC',
      productHandle: 'whey-protein',
      title: 'Whey Protein',
      variantTitle: 'Chocolate',
      image: { src: '/img/whey.webp', alt: 'Whey' },
      price: { amount: 45, currency: 'USD' },
      quantity: 2,
    });
  });

  it('puts the product size on the line, and leaves it out without one', () => {
    const product = { ...makeOrderProduct([makeVariant()]), size: '4 lb' };
    expect(productCartLine(product, makeVariant(), 1).size).toBe('4 lb');
    expect(
      productCartLine(makeOrderProduct([makeVariant()]), makeVariant(), 1).size,
    ).toBeUndefined();
  });

  it('keeps the quantity within the line limits', () => {
    const product = makeOrderProduct([makeVariant()]);
    expect(productCartLine(product, makeVariant(), 0).quantity).toBe(1);
    expect(productCartLine(product, makeVariant(), 500).quantity).toBe(99);
  });

  it('has no image when the product has none', () => {
    const product = { ...makeOrderProduct([makeVariant()]), image: undefined };
    expect(productCartLine(product, makeVariant(), 1).image).toBeUndefined();
  });
});
