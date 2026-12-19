import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES } from './icons';
import { catalogSchemas } from './schema';

const base = { imageSrc: z.string(), categoryRef: z.string() };
const product = {
  title: 'Whey',
  sku: 'BFP-PRO-001',
  price: { amount: 10 },
  variants: [
    {
      id: 'v1',
      sku: 'BFP-PRO-001',
      title: 'Default',
      price: { amount: 10 },
    },
  ],
};

describe('catalogSchemas', () => {
  it('fills defaults on a minimal product', () => {
    const p = catalogSchemas(base).product.parse(product);
    expect(p.price?.currency).toBe('USD');
    expect(p.variants[0]?.available).toBe(true);
    expect(p.images).toEqual([]);
    expect(p.categories).toEqual([]);
  });

  it('needs at least one variant', () => {
    expect(
      catalogSchemas(base).product.safeParse({ ...product, variants: [] })
        .success,
    ).toBe(false);
  });

  it('enforces the SKU format only when settings are given', () => {
    const bad = {
      ...product,
      sku: 'whey',
      variants: [{ ...product.variants[0], sku: 'whey' }],
    };
    expect(catalogSchemas(base).product.safeParse(bad).success).toBe(true);
    const strict = catalogSchemas({
      ...base,
      sku: { prefix: 'BFP', minDigits: 3 },
    });
    expect(strict.product.safeParse(bad).success).toBe(false);
    expect(strict.product.safeParse(product).success).toBe(true);
  });

  it('keeps the internal fields', () => {
    const p = catalogSchemas(base).product.parse({
      ...product,
      reviewNote: 'check',
      catalogPage: 4,
    });
    expect(p.reviewNote).toBe('check');
    expect(p.catalogPage).toBe(4);
  });

  it('fills defaults for the catalog fields', () => {
    const p = catalogSchemas(base).product.parse(product);
    expect({
      brand: p.brand,
      size: p.size,
      servings: p.servings,
      benefits: p.benefits,
      includes: p.includes,
      isCombo: p.isCombo,
      promo: p.promo,
      featured: p.featured,
      variantKind: p.variantKind,
    }).toEqual({
      brand: undefined,
      size: undefined,
      servings: undefined,
      benefits: [],
      includes: [],
      isCombo: false,
      promo: undefined,
      featured: false,
      variantKind: 'flavor',
    });
  });

  it('reads the catalog fields when given', () => {
    const p = catalogSchemas(base).product.parse({
      ...product,
      brand: 'Monverd',
      size: '4 lb',
      servings: 30,
      benefits: ['Energía'],
      includes: ['Gomitas'],
      isCombo: true,
      promo: '3 x $50.00',
      featured: true,
      variantKind: 'option',
    });
    expect({
      brand: p.brand,
      size: p.size,
      servings: p.servings,
      benefits: p.benefits,
      includes: p.includes,
      isCombo: p.isCombo,
      promo: p.promo,
      featured: p.featured,
      variantKind: p.variantKind,
    }).toEqual({
      brand: 'Monverd',
      size: '4 lb',
      servings: 30,
      benefits: ['Energía'],
      includes: ['Gomitas'],
      isCombo: true,
      promo: '3 x $50.00',
      featured: true,
      variantKind: 'option',
    });
  });

  it('accepts a product file with a leftover freeShipping line and drops the line', () => {
    const p = catalogSchemas(base).product.parse({
      ...product,
      freeShipping: true,
    });
    expect(p.title).toBe('Whey');
    expect(p).not.toHaveProperty('freeShipping');
  });

  it('accepts only the two variant kinds', () => {
    const { product: schema } = catalogSchemas(base);
    expect(
      schema.safeParse({ ...product, variantKind: 'flavor' }).success,
    ).toBe(true);
    expect(
      schema.safeParse({ ...product, variantKind: 'option' }).success,
    ).toBe(true);
    expect(schema.safeParse({ ...product, variantKind: 'other' }).success).toBe(
      false,
    );
  });

  it.each([
    [0, false],
    [1, true],
    [1.5, false],
  ])('servings %s is valid: %s', (servings, valid) => {
    expect(
      catalogSchemas(base).product.safeParse({ ...product, servings }).success,
    ).toBe(valid);
  });

  it('validates category skuCode', () => {
    const { category } = catalogSchemas(base);
    expect(category.parse({ title: 'P', skuCode: 'PRO' }).description).toBe('');
    expect(category.safeParse({ title: 'P', skuCode: 'pro' }).success).toBe(
      false,
    );
  });

  it('fills the accent and icon of a category', () => {
    const c = catalogSchemas(base).category.parse({ title: 'P' });
    expect({ accent: c.accent, icon: c.icon }).toEqual({
      accent: 'default',
      icon: 'leaf',
    });
  });

  it.each(['default', 'kids', 'fem', 'masc'])(
    'accepts the accent "%s"',
    (accent) => {
      expect(
        catalogSchemas(base).category.safeParse({ title: 'P', accent }).success,
      ).toBe(true);
    },
  );

  it('keeps the price a source stores, as Shopify does', () => {
    expect(catalogSchemas(base).product.parse(product).price).toEqual({
      amount: 10,
      currency: 'USD',
    });
  });

  it('refuses a stored price in a local product, with the reason', () => {
    const { product: local } = catalogSchemas({
      ...base,
      priceSource: 'variants',
    });
    const result = local.safeParse(product);
    expect(result.success).toBe(false);
    expect(
      result.error?.issues.map((issue) => [
        issue.path.join('.'),
        issue.message,
      ]),
    ).toEqual([
      [
        'price',
        'Remove the price line: a local product has no price of its own, its price is the lowest variant price.',
      ],
    ]);
  });

  it('accepts a local product without a price', () => {
    const { product: local } = catalogSchemas({
      ...base,
      priceSource: 'variants',
    });
    expect(local.safeParse({ ...product, price: undefined }).success).toBe(
      true,
    );
  });

  it.each(ICON_NAMES)('accepts the icon "%s"', (icon) => {
    expect(
      catalogSchemas(base).category.safeParse({ title: 'P', icon }).success,
    ).toBe(true);
  });

  it('rejects an unknown accent or icon', () => {
    const { category } = catalogSchemas(base);
    expect(category.safeParse({ title: 'P', accent: 'blue' }).success).toBe(
      false,
    );
    expect(category.safeParse({ title: 'P', icon: 'star' }).success).toBe(
      false,
    );
  });
});
