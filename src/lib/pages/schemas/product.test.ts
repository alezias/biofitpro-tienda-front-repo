import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { productSchema } from './product';

const makeProduct = () => ({
  metaSuffix: ' — Tienda',
  breadcrumbHome: 'Inicio',
  optionsLegend: 'Talla',
  addToCart: 'Agregar',
  accordion: [{ title: 'Envío', text: 'Gratis desde $50' }],
  relatedTitle: 'Relacionados',
});

describe('productSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(productSchema().parse(makeProduct())).toEqual(makeProduct());
  });

  it.each([
    'metaSuffix',
    'breadcrumbHome',
    'optionsLegend',
    'addToCart',
    'accordion',
    'relatedTitle',
  ])('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeProduct() };
    delete file[key];
    expect(productSchema().safeParse(file).success).toBe(false);
  });

  it('requires a heading and a paragraph in each accordion block', () => {
    const file = { ...makeProduct(), accordion: [{ title: 'Envío' }] };
    expect(productSchema().safeParse(file).success).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(productSchema())).toEqual([]);
  });
});
