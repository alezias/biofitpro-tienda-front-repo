import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { productSchema } from './product';

const makeProduct = () => ({
  metaSuffix: ' — Tienda',
  breadcrumbLabel: 'Ruta',
  breadcrumbHome: 'Inicio',
  flavorLegend: 'Sabor',
  optionLegend: 'Presentación',
  unavailableLabel: 'Agotado',
  servingsTemplate: '{servings} porciones',
  includesTitle: 'Incluye',
  benefitsTitle: 'Beneficios',
  quantityLabel: 'Cantidad',
  quantityDecrease: 'Restar uno',
  quantityIncrease: 'Sumar uno',
  addToCart: 'Agregar',
  orderWhatsapp: 'Pedir',
  freeShippingBadge: 'Envío gratis desde {threshold}',
  assurance: [{ icon: 'truck', text: 'Envío gratis desde {threshold}' }],
  relatedEyebrow: 'También',
  relatedTitle: 'Productos *relacionados*',
  relatedLinkLabel: 'Ver más',
  relatedCount: 4,
});

const REQUIRED_TEXT = [
  'metaSuffix',
  'breadcrumbLabel',
  'breadcrumbHome',
  'flavorLegend',
  'optionLegend',
  'unavailableLabel',
  'servingsTemplate',
  'includesTitle',
  'benefitsTitle',
  'quantityLabel',
  'quantityDecrease',
  'quantityIncrease',
  'addToCart',
  'orderWhatsapp',
  'freeShippingBadge',
  'assurance',
  'relatedEyebrow',
  'relatedTitle',
  'relatedLinkLabel',
  'relatedCount',
];

describe('productSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(productSchema().parse(makeProduct())).toEqual(makeProduct());
  });

  it.each(REQUIRED_TEXT)('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeProduct() };
    delete file[key];
    expect(productSchema().safeParse(file).success).toBe(false);
  });

  it.each([0, 4])('accepts %i assurance items', (count) => {
    const item = { icon: 'clock', text: 'Hoy' };
    const file = {
      ...makeProduct(),
      assurance: Array.from({ length: count }, () => item),
    };
    expect(productSchema().safeParse(file).success).toBe(true);
  });

  it('refuses a fifth assurance item', () => {
    const item = { icon: 'clock', text: 'Hoy' };
    const file = {
      ...makeProduct(),
      assurance: Array.from({ length: 5 }, () => item),
    };
    expect(productSchema().safeParse(file).success).toBe(false);
  });

  it('refuses an icon outside the set', () => {
    const file = {
      ...makeProduct(),
      assurance: [{ icon: 'star', text: 'Hoy' }],
    };
    expect(productSchema().safeParse(file).success).toBe(false);
  });

  it.each([1, 8])('accepts a related count of %i', (relatedCount) => {
    expect(
      productSchema().safeParse({ ...makeProduct(), relatedCount }).success,
    ).toBe(true);
  });

  it.each([0, 9, 2.5])('refuses a related count of %p', (relatedCount) => {
    expect(
      productSchema().safeParse({ ...makeProduct(), relatedCount }).success,
    ).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(productSchema())).toEqual([]);
  });
});
