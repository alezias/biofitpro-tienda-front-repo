import { describe, expect, it } from 'vitest';
import type { Language } from '../content-text';
import {
  CATEGORY_CODE,
  checkCatalogSkus,
  nextSku,
  parseSku,
  skuFormat,
  skuNumberExample,
  skuPatterns,
} from './sku';

const settings = { prefix: 'BFP', minDigits: 3 };
const product = (
  handle: string,
  sku: string,
  variants: [string, string][],
  categoryCodes: Record<string, string | undefined> = { proteinas: 'PRO' },
) => ({
  handle,
  sku,
  variants: variants.map(([title, s]) => ({ title, sku: s })),
  categoryCodes,
});
const check = (
  products: ReturnType<typeof product>[],
  format = true,
  language: Language = 'en',
) => checkCatalogSkus(products, settings, { format, language });

describe('format', () => {
  it('product SKUs have no suffix, variant SKUs an optional one', () => {
    const { product: p, variant: v } = skuPatterns(settings);
    expect(p.test('BFP-PRO-001')).toBe(true);
    expect(p.test('BFP-PRO-1234')).toBe(true);
    expect(p.test('BFP-PRO-001-CHOC')).toBe(false);
    expect(p.test('BFP-PRO-01')).toBe(false);
    expect(p.test('NJX-PRO-001')).toBe(false);
    expect(p.test('bfp-pro-001')).toBe(false);
    expect(v.test('BFP-PRO-001')).toBe(true);
    expect(v.test('BFP-PRO-001-CHOC')).toBe(true);
    expect(v.test('BFP-PRO-001-')).toBe(false);
  });

  it('escapes regex characters in the prefix', () => {
    const { product: p } = skuPatterns({ prefix: 'A.B', minDigits: 2 });
    expect(p.test('A.B-PRO-01')).toBe(true);
    expect(p.test('AxB-PRO-01')).toBe(false);
  });

  it('describes itself for error messages, in the language asked for', () => {
    expect(skuFormat(settings, 'en')).toBe(
      'BFP-<CATEGORY CODE>-<001>, variants optionally with -<SUFFIX>',
    );
    expect(skuFormat(settings, 'es')).toBe(
      'BFP-<CÓDIGO DE CATEGORÍA>-<001>, las variantes pueden añadir -<SUFIJO>',
    );
  });

  it.each([
    [1, '1'],
    [3, '001'],
    [5, '00001'],
  ])(
    'writes the smallest number for %i digits as %s',
    (minDigits, expected) => {
      expect(skuNumberExample({ prefix: 'BFP', minDigits })).toBe(expected);
    },
  );

  it('category codes are 2 to 5 capitals or digits', () => {
    expect(CATEGORY_CODE.test('PRO')).toBe(true);
    expect(CATEGORY_CODE.test('P')).toBe(false);
    expect(CATEGORY_CODE.test('pro')).toBe(false);
    expect(CATEGORY_CODE.test('ABCDEF')).toBe(false);
  });
});

describe('parseSku', () => {
  it('splits a variant SKU', () => {
    expect(parseSku('BFP-PRO-012-VAN', settings)).toEqual({
      prefix: 'BFP',
      code: 'PRO',
      number: 12,
      base: 'BFP-PRO-012',
      suffix: 'VAN',
    });
  });

  it('has no suffix key on a product SKU', () => {
    expect(parseSku('BFP-PRO-012', settings)).toEqual({
      prefix: 'BFP',
      code: 'PRO',
      number: 12,
      base: 'BFP-PRO-012',
    });
  });

  it('returns null for anything else', () => {
    expect(parseSku('whey-protein', settings)).toBeNull();
    expect(parseSku('NJX-PRO-001', settings)).toBeNull();
  });
});

describe('nextSku', () => {
  const skus = ['BFP-PRO-001', 'BFP-PRO-003-CHOC', 'BFP-CRE-009', 'junk'];

  it('follows the highest number in use for that code, zero-padded', () => {
    expect(nextSku(skus, 'PRO', settings)).toBe('BFP-PRO-004');
    expect(nextSku(skus, 'CRE', settings)).toBe('BFP-CRE-010');
  });

  it('starts at 001 for an unused code', () => {
    expect(nextSku(skus, 'FIB', settings)).toBe('BFP-FIB-001');
  });
});

describe('checkCatalogSkus', () => {
  it('a clean catalog has no errors', () => {
    expect(
      check([
        product('whey', 'BFP-PRO-001', [
          ['Chocolate', 'BFP-PRO-001-CHOC'],
          ['Vainilla', 'BFP-PRO-001-VAN'],
        ]),
        product('isolate', 'BFP-PRO-002', [['Default', 'BFP-PRO-002']]),
      ]),
    ).toEqual([]);
  });

  it('names both entries of a duplicate and suggests the next free number', () => {
    const errors = check([
      product('whey', 'BFP-PRO-001', [['Default', 'BFP-PRO-001']]),
      product('isolate', 'BFP-PRO-001', [['Default', 'BFP-PRO-001']]),
    ]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(
      '"BFP-PRO-001" is used by product whey and product isolate. Next free: BFP-PRO-002.',
    );
  });

  it('words every problem in Spanish when asked', () => {
    const errors = check(
      [
        product('whey', 'BFP-PRO-001', [['Default', 'BFP-PRO-001']]),
        product('isolate', 'BFP-PRO-001', [['Default', 'BFP-PRO-001']]),
        product('creatina', 'BFP-PRO-007', [['Default', 'BFP-PRO-007']], {
          creatinas: 'CRE',
        }),
      ],
      true,
      'es',
    );
    expect(errors).toEqual([
      'El SKU "BFP-PRO-001" lo usan el producto whey y el producto isolate. Siguiente libre: BFP-PRO-008.',
      'Producto creatina: el SKU "BFP-PRO-007" tiene el código de categoría PRO, pero sus categorías (creatinas) usan CRE. Siguiente libre: BFP-CRE-001.',
    ]);
  });

  it("lets one variant share the product's SKU, and flags the second", () => {
    const errors = check([
      product('whey', 'BFP-PRO-001', [
        ['Chocolate', 'BFP-PRO-001'],
        ['Vainilla', 'BFP-PRO-001'],
      ]),
    ]);
    expect(errors).toEqual([
      'SKU "BFP-PRO-001" is used by product whey and whey (variant Vainilla). Next free: BFP-PRO-002.',
    ]);
  });

  it("flags a SKU whose category code is not the product category's", () => {
    const errors = check([
      product('creatina', 'BFP-PRO-007', [['Default', 'BFP-PRO-007']], {
        creatinas: 'CRE',
      }),
    ]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(
      'creatina: SKU "BFP-PRO-007" has category code PRO, but its categories (creatinas) use CRE. Next free: BFP-CRE-001.',
    );
  });

  it('flags a category without a skuCode, a bad format and a variant outside its product', () => {
    const errors = check([
      product('a', 'BFP-PRO-001', [['Default', 'BFP-PRO-001']], {
        misc: undefined,
      }),
      product('b', 'whey-protein', [['Default', 'whey-protein']]),
      product('c', 'BFP-PRO-003', [['Choc', 'BFP-PRO-004-CHOC']]),
    ]);
    expect(errors).toHaveLength(3);
    expect(errors[0]).toMatch(
      /a: .* but its categories \(misc\) have no skuCode/,
    );
    expect(errors[1]).toMatch(
      /b: SKU "whey-protein" is not in the format BFP-<CATEGORY CODE>-<001>.* For example BFP-PRO-005\./,
    );
    expect(errors[2]).toContain(
      'c (variant Choc): SKU "BFP-PRO-004-CHOC" must be the product\'s SKU "BFP-PRO-003", optionally followed by -<SUFFIX> (e.g. BFP-PRO-003-CHOC)',
    );
  });

  it('flags a product without any category', () => {
    const errors = check([
      product('a', 'BFP-PRO-001', [['Default', 'BFP-PRO-001']], {}),
    ]);
    expect(errors[0]).toContain('it has no category');
  });

  it('flags a product SKU that carries a suffix', () => {
    const errors = check([
      product('a', 'BFP-PRO-001-X', [['Default', 'BFP-PRO-001-X']]),
    ]);
    expect(errors[0]).toContain('is not in the format');
  });

  it('suggests a generic suffix for a variant title with no usable characters', () => {
    const errors = check([product('a', 'BFP-PRO-001', [['★', 'oops']])]);
    expect(errors[0]).toContain('(e.g. BFP-PRO-001-A)');
  });

  it('without format checks (remote catalog), only duplicates count', () => {
    const errors = check(
      [
        product(
          'x',
          'shopify-1',
          [
            ['A', 'shopify-1'],
            ['B', 'X-2'],
          ],
          {},
        ),
        product('y', 'X-2', [['A', 'X-2']], {}),
      ],
      false,
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('"X-2" is used by x (variant B) and product y');
  });
});
