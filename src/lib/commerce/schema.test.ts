import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import type { Language } from '../content-text';
import { undescribedFields } from '../pages/shared';
import { ICON_NAMES } from './icons';
import { catalogSchemas } from './schema';

const base = { imageSrc: z.string(), categoryRef: z.string() };

/** What an editor reads when a local product carries a stored price, in each language. */
const strayPriceMessage: Record<Language, string> = {
  en: 'Remove the price line: a local product has no price of its own, its price is the lowest variant price.',
  es: 'Quita la línea "price": un producto local no tiene precio propio, su precio es el de la variante más barata.',
};
/** What an editor reads for a negative amount, and for a required text left empty, in each language. */
const amountNegativeMessage: Record<Language, string> = {
  en: 'The amount cannot be negative: enter 0 or more, e.g. 45 or 12.5.',
  es: 'El monto no puede ser negativo: escribe 0 o más, p. ej. 45 o 12.5.',
};
const requiredMessage: Record<Language, string> = {
  en: 'This field is required: enter a value.',
  es: 'Este campo es obligatorio: escribe un valor.',
};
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

/** The same product as a local file: a category, and no price of its own. */
const localProduct = {
  ...product,
  price: undefined,
  categories: ['proteinas'],
};

describe('catalogSchemas', () => {
  it('lets a local product and its only variant leave every code empty', () => {
    const { product: schema } = catalogSchemas({
      ...base,
      sku: { prefix: 'BFP', minDigits: 3 },
      priceSource: 'variants',
    });
    for (const empty of [undefined, '', '  ']) {
      const result = schema.safeParse({
        ...localProduct,
        sku: empty,
        variants: [
          { id: empty, sku: empty, title: empty, price: { amount: 1 } },
        ],
      });
      expect(result.error).toBeUndefined();
    }
  });

  it('needs a name on each of two or more local variants', () => {
    const { product: schema } = catalogSchemas({
      ...base,
      priceSource: 'variants',
      language: 'en',
    });
    const result = schema.safeParse({
      ...localProduct,
      variants: [
        { title: 'M', price: { amount: 1 } },
        { price: { amount: 1 } },
      ],
    });
    expect(result.error?.issues.map((i) => [i.path, i.message])).toEqual([
      [
        ['variants', 1, 'title'],
        'With two or more variants, each one needs a name.',
      ],
    ]);
  });

  it.each([undefined, [], ['']])(
    'needs a category on a local product: %j',
    (categories) => {
      const { product: schema } = catalogSchemas({
        ...base,
        priceSource: 'variants',
        language: 'en',
      });
      expect(
        schema
          .safeParse({ ...localProduct, categories })
          .error?.issues.map((i) => [i.path, i.message]),
      ).toEqual([[['categories'], 'Pick at least one category.']]);
    },
  );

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
      variantKind: p.variantKind,
    }).toEqual({
      brand: undefined,
      size: undefined,
      servings: undefined,
      benefits: [],
      includes: [],
      isCombo: false,
      promo: undefined,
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
      variantKind: p.variantKind,
    }).toEqual({
      brand: 'Monverd',
      size: '4 lb',
      servings: 30,
      benefits: ['Energía'],
      includes: ['Gomitas'],
      isCombo: true,
      promo: '3 x $50.00',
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

  it.each(['default', 'accent-1', 'accent-2', 'accent-3'])(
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

  it.each(['es', 'en'] as const)(
    'refuses a stored price in a local product, with the reason in %s',
    (language) => {
      const { product: local } = catalogSchemas({
        ...base,
        priceSource: 'variants',
        language,
      });
      const result = local.safeParse({ ...localProduct, price: product.price });
      expect(result.success).toBe(false);
      expect(
        result.error?.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      ).toEqual([['price', strayPriceMessage[language]]]);
    },
  );

  it('gives the reason in Spanish when no language is given', () => {
    const { product: local } = catalogSchemas({
      ...base,
      priceSource: 'variants',
    });
    expect(
      local.safeParse({ ...localProduct, price: product.price }).error
        ?.issues[0]?.message,
    ).toBe(strayPriceMessage.es);
  });

  it('accepts a local product without a price', () => {
    const { product: local } = catalogSchemas({
      ...base,
      priceSource: 'variants',
    });
    expect(local.safeParse(localProduct).success).toBe(true);
  });

  // The same call Astro makes to write .astro/collections/products.schema.json, the file a CMS reads.
  const jsonProperties = (priceSource?: 'variants'): string[] =>
    Object.keys(
      (
        z.toJSONSchema(catalogSchemas({ ...base, priceSource }).product, {
          unrepresentable: 'any',
          io: 'input',
        }) as { properties: Record<string, unknown> }
      ).properties,
    );

  it('leaves the price out of the JSON schema of a local product, so a CMS form has no price field', () => {
    const local = jsonProperties('variants');
    expect(local).not.toContain('price');
    expect(local).toContain('compareAtPrice');
    expect(local).toContain('variants');
  });

  it('keeps the price in the JSON schema of a Shopify product', () => {
    expect(jsonProperties()).toContain('price');
  });

  it.each([{ amount: 10 }, { amount: 10, currency: 'USD' }, null, 0, ''])(
    'refuses a stray price %j in a local product with the same message',
    (price) => {
      const { product: local } = catalogSchemas({
        ...base,
        priceSource: 'variants',
        language: 'en',
      });
      const result = local.safeParse({ ...localProduct, price });
      expect(
        result.error?.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      ).toEqual([['price', strayPriceMessage.en]]);
    },
  );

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

  it('requires a title and a SKU on a product', () => {
    const { product: schema } = catalogSchemas(base);
    expect(schema.safeParse({ ...product, title: undefined }).success).toBe(
      false,
    );
    expect(schema.safeParse({ ...product, sku: undefined }).success).toBe(
      false,
    );
  });

  it('reads a price as a non-negative amount', () => {
    const { product: schema } = catalogSchemas(base);
    const withPrice = (price: unknown) =>
      schema.safeParse({ ...product, price });
    expect(withPrice({ amount: -1 }).success).toBe(false);
    expect(withPrice({ amount: 0 }).success).toBe(true);
    expect(withPrice({ amount: '10' }).success).toBe(false);
  });

  it.each(['es', 'en'] as const)(
    'says in %s that an amount cannot be negative, and that a missing name is required',
    (language) => {
      const { product: schema } = catalogSchemas({ ...base, language });
      const problems = (override: Record<string, unknown>) =>
        schema
          .safeParse({ ...product, ...override })
          .error?.issues.map((issue) => [issue.path.join('.'), issue.message]);
      expect(problems({ price: { amount: -1 } })).toEqual([
        ['price.amount', amountNegativeMessage[language]],
      ]);
      expect(problems({ title: undefined })).toEqual([
        ['title', requiredMessage[language]],
      ]);
      expect(problems({ sku: '' })).toEqual([
        ['sku', requiredMessage[language]],
      ]);
    },
  );

  it.each([
    ['EUR', true],
    ['US', false],
    ['USDX', false],
  ])(
    'needs a three-letter currency code: %s is valid: %s',
    (currency, valid) => {
      expect(
        catalogSchemas(base).product.safeParse({
          ...product,
          price: { amount: 10, currency },
        }).success,
      ).toBe(valid);
    },
  );

  it('checks a compare-at price like a price', () => {
    const { product: schema } = catalogSchemas(base);
    expect(
      schema.safeParse({ ...product, compareAtPrice: { amount: 12 } }).success,
    ).toBe(true);
    expect(
      schema.safeParse({ ...product, compareAtPrice: { amount: -1 } }).success,
    ).toBe(false);
  });

  it.each([
    ['an id', { id: undefined }],
    ['a SKU', { sku: '' }],
    ['a title', { title: undefined }],
    ['a price', { price: undefined }],
  ])('requires %s on every variant', (_field, change) => {
    const { product: schema } = catalogSchemas(base);
    expect(
      schema.safeParse({
        ...product,
        variants: [{ ...product.variants[0], ...change }],
      }).success,
    ).toBe(false);
  });

  it('keeps a variant that is off sale as not available', () => {
    const p = catalogSchemas(base).product.parse({
      ...product,
      variants: [{ ...product.variants[0], available: false }],
    });
    expect(p.variants[0]?.available).toBe(false);
  });

  it('trims a SKU, and refuses one that is blank', () => {
    const { product: schema } = catalogSchemas(base);
    expect(schema.parse({ ...product, sku: '  BFP-PRO-001 ' }).sku).toBe(
      'BFP-PRO-001',
    );
    expect(schema.safeParse({ ...product, sku: '   ' }).success).toBe(false);
  });

  it.each([
    ['BFP-PRO-001', true],
    ['BFP-PRO-0001', true],
    ['NJX-PRO-001', false],
    ['BFP-PRO-01', false],
    ['BFP-pro-001', false],
    ['BFP-P-001', false],
    ['BFP-PROTEI-001', false],
    ['BFP-PRO-001-CHOC', false],
  ])('a product SKU %s is valid with the store format: %s', (sku, valid) => {
    const { product: schema } = catalogSchemas({
      ...base,
      sku: { prefix: 'BFP', minDigits: 3 },
    });
    expect(schema.safeParse({ ...product, sku }).success).toBe(valid);
  });

  it.each([
    ['BFP-PRO-001', true],
    ['BFP-PRO-001-CHOC', true],
    ['BFP-PRO-001-M2', true],
    ['BFP-PRO-001-', false],
    ['BFP-PRO-001-choc', false],
    ['NJX-PRO-001-CHOC', false],
  ])('a variant SKU %s is valid with the store format: %s', (sku, valid) => {
    const { product: schema } = catalogSchemas({
      ...base,
      sku: { prefix: 'BFP', minDigits: 3 },
    });
    expect(
      schema.safeParse({
        ...product,
        variants: [{ ...product.variants[0], sku }],
      }).success,
    ).toBe(valid);
  });

  it.each([
    [
      'en',
      'SKU format: BFP-<CATEGORY CODE>-<001>, variants optionally with -<SUFFIX>',
    ],
    [
      'es',
      'Formato de SKU: BFP-<CÓDIGO DE CATEGORÍA>-<001>; las variantes pueden añadir -<SUFIJO>.',
    ],
  ] as const)(
    'explains the store SKU format in %s when a SKU breaks it',
    (language, expected) => {
      const { product: schema } = catalogSchemas({
        ...base,
        sku: { prefix: 'BFP', minDigits: 3 },
        language,
      });
      const result = schema.safeParse({ ...product, sku: 'whey' });
      expect(
        result.error?.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      ).toEqual([['sku', expected]]);
    },
  );

  it('writes the example number with as many digits as the format asks', () => {
    const { product: schema } = catalogSchemas({
      ...base,
      sku: { prefix: 'ZZ', minDigits: 5 },
      language: 'en',
    });
    expect(
      schema.safeParse({ ...product, sku: 'whey' }).error?.issues[0]?.message,
    ).toBe(
      'SKU format: ZZ-<CATEGORY CODE>-<00001>, variants optionally with -<SUFFIX>',
    );
  });

  it('requires an image source, and keeps the source and alt text', () => {
    const { product: schema } = catalogSchemas(base);
    expect(
      schema.safeParse({ ...product, images: [{ alt: 'Foto' }] }).success,
    ).toBe(false);
    expect(
      schema.safeParse({ ...product, images: [{ src: 42, alt: 'Foto' }] })
        .success,
    ).toBe(false);
    expect(
      schema.parse({
        ...product,
        images: [{ src: 'https://cdn.example/x.jpg', alt: 'Foto' }],
      }).images,
    ).toEqual([{ src: 'https://cdn.example/x.jpg', alt: 'Foto' }]);
  });

  it('gives an image an empty alt text when none is written', () => {
    const p = catalogSchemas(base).product.parse({
      ...product,
      images: [{ src: 'x.jpg' }],
    });
    expect(p.images).toEqual([{ src: 'x.jpg', alt: '' }]);
  });

  it('fills the empty lists of a minimal product', () => {
    const p = catalogSchemas(base).product.parse(product);
    expect({
      tags: p.tags,
      benefits: p.benefits,
      includes: p.includes,
    }).toEqual({ tags: [], benefits: [], includes: [] });
  });

  it('checks each category with the reference schema', () => {
    const { product: schema } = catalogSchemas(base);
    expect(
      schema.safeParse({ ...product, categories: ['proteinas'] }).success,
    ).toBe(true);
    expect(schema.safeParse({ ...product, categories: [42] }).success).toBe(
      false,
    );
  });

  it('reads the numbers and booleans of a product', () => {
    const { product: schema } = catalogSchemas(base);
    expect(schema.safeParse({ ...product, order: '2' }).success).toBe(false);
    expect(schema.safeParse({ ...product, isCombo: 'yes' }).success).toBe(
      false,
    );
  });

  it.each([
    [0, false],
    [1, true],
    [1.5, false],
  ])('catalogPage %s is valid: %s', (catalogPage, valid) => {
    expect(
      catalogSchemas(base).product.safeParse({ ...product, catalogPage })
        .success,
    ).toBe(valid);
  });

  it.each([
    ['PRO', true],
    ['AB', true],
    ['ABCDE', true],
    ['A', false],
    ['ABCDEF', false],
    ['P-O', false],
  ])('skuCode %s is valid: %s', (skuCode, valid) => {
    expect(
      catalogSchemas(base).category.safeParse({ title: 'P', skuCode }).success,
    ).toBe(valid);
  });

  it.each([
    ['en', 'skuCode: 2–5 capital letters or digits'],
    ['es', 'Código para SKU: de 2 a 5 letras mayúsculas o números.'],
  ] as const)(
    'explains the skuCode rule in %s in its error message',
    (language, expected) => {
      const result = catalogSchemas({ ...base, language }).category.safeParse({
        title: 'P',
        skuCode: 'pro',
      });
      expect(result.error?.issues.map((issue) => issue.message)).toEqual([
        expected,
      ]);
    },
  );

  it('requires a category title, and checks its image', () => {
    const { category: schema } = catalogSchemas(base);
    expect(schema.safeParse({ skuCode: 'PRO' }).success).toBe(false);
    expect(
      schema.parse({ title: 'P', image: { src: 'c.jpg', alt: 'C' } }).image,
    ).toEqual({ src: 'c.jpg', alt: 'C' });
    expect(schema.safeParse({ title: 'P', image: { alt: 'C' } }).success).toBe(
      false,
    );
  });

  it.each([
    ['product', undefined],
    ['product', 'variants'],
    ['category', undefined],
  ] as const)(
    'gives every field of the %s schema (price source %s) a Spanish label and help, the hint the CMS shows',
    (name, priceSource) => {
      const missing = undescribedFields(
        catalogSchemas({ ...base, priceSource })[name],
      );
      expect(missing, 'fields without a label or help').toEqual([]);
    },
  );

  it.each([
    ['product', undefined],
    ['product', 'variants'],
    ['category', undefined],
  ] as const)(
    'gives every field of the English %s schema (price source %s) its help',
    (name, priceSource) => {
      const missing = undescribedFields(
        catalogSchemas({ ...base, priceSource, language: 'en' })[name],
        false,
      );
      expect(missing, 'fields without help').toEqual([]);
    },
  );

  it.each([
    ['es', undefined],
    ['es', 'variants'],
    ['en', undefined],
    ['en', 'variants'],
  ] as const)(
    'names one item of each product list in the %s schema (price source %s)',
    (language, priceSource) => {
      const { properties } = z.toJSONSchema(
        catalogSchemas({ ...base, language, priceSource }).product,
        { io: 'input' },
      ) as unknown as {
        properties: Record<string, { items?: { title?: string } }>;
      };
      const names = Object.entries(properties).flatMap(([key, field]) =>
        field.items ? [[key, field.items.title]] : [],
      );
      const expected = {
        es: {
          images: 'Foto',
          variants: 'Variante',
          categories: 'Categoría',
          tags: 'Etiqueta',
          benefits: 'Beneficio',
          includes: 'Producto',
        },
        en: {
          images: 'Photo',
          variants: 'Variant',
          categories: 'Category',
          tags: 'Tag',
          benefits: 'Benefit',
          includes: 'Product',
        },
      };
      expect(Object.fromEntries(names)).toEqual(expected[language]);
    },
  );

  const titleOf = (language?: Language) =>
    (
      z.toJSONSchema(catalogSchemas({ ...base, language }).product, {
        io: 'input',
      }) as unknown as {
        properties: { title: { title?: string; description: string } };
      }
    ).properties.title;

  it('carries the Spanish label and help in the JSON Schema by default', () => {
    expect(titleOf()).toMatchObject({
      title: 'Nombre',
      description: 'Nombre del producto, como se ve en el sitio.',
    });
  });

  it('carries the English help, and no label, with the English switch', () => {
    const english = titleOf('en');
    expect(english.description).toBe('Product name, as shown on the site.');
    expect(Object.hasOwn(english, 'title')).toBe(false);
  });

  it('refuses an empty product or category title, with the required message', () => {
    const schemas = catalogSchemas({ ...base });
    for (const name of ['product', 'category'] as const) {
      const issues = schemas[name]
        .safeParse({ title: '' })
        .error?.issues.filter((issue) => issue.path.join('.') === 'title');
      expect(issues?.map((issue) => issue.message)).toEqual([
        'Este campo es obligatorio: escribe un valor.',
      ]);
    }
  });
});
