import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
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
    expect(p.price.currency).toBe('USD');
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

  it('validates category skuCode', () => {
    const { category } = catalogSchemas(base);
    expect(category.parse({ title: 'P', skuCode: 'PRO' }).description).toBe('');
    expect(category.safeParse({ title: 'P', skuCode: 'pro' }).success).toBe(
      false,
    );
  });
});
