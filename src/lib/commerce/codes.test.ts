import { describe, expect, it } from 'vitest';
import { checkVariantIds, fillCodes } from './codes';

describe('fillCodes', () => {
  it('names a lone variant and its codes after the file', () => {
    expect(fillCodes('te-verde', { sku: '', variants: [{ id: ' ' }] })).toEqual(
      {
        sku: 'te-verde',
        variants: [
          { id: 'te-verde', sku: 'te-verde', title: 'Default', idFilled: true },
        ],
      },
    );
  });

  it('gives a lone variant the stored product SKU', () => {
    expect(
      fillCodes('whey', { sku: 'BFP-PRO-001', variants: [{}] }).variants[0],
    ).toMatchObject({ id: 'whey', sku: 'BFP-PRO-001' });
  });

  it('adds the variant name, as a slug, when there are several', () => {
    const { variants } = fillCodes('whey', {
      sku: 'BFP-PRO-001',
      variants: [{ title: 'Piña Colada 2.5 lb' }, { title: 'Coco' }],
    });
    expect(variants.map((v) => [v.id, v.sku])).toEqual([
      ['whey-pina-colada-2-5-lb', 'whey-pina-colada-2-5-lb'],
      ['whey-coco', 'whey-coco'],
    ]);
  });

  it('keeps every stored code', () => {
    const stored = { id: 'x', sku: 'BFP-PRO-001-M', title: 'M' };
    expect(
      fillCodes('whey', { sku: 'BFP-PRO-001', variants: [stored] }).variants,
    ).toEqual([{ ...stored, idFilled: false }]);
  });
});

describe('checkVariantIds', () => {
  it('names two variants of a product that end up with one id', () => {
    expect(
      checkVariantIds(
        [
          { handle: 'a', variants: [{ title: 'M' }, { title: 'm!' }] },
          { handle: 'b', variants: [{ title: 'M' }, { title: 'L' }] },
          {
            handle: 'c',
            variants: [{ title: 'S', id: 'c-l' }, { title: 'L' }],
          },
        ],
        'en',
      ),
    ).toEqual([
      'Product a: variants "M" and "m!" end up with the same id "a-m". Rename one or enter another id.',
      'Product c: variants "S" and "L" end up with the same id "c-l". Rename one or enter another id.',
    ]);
  });
});
