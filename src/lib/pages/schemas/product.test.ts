import { describe, expect, it } from 'vitest';
import { BUY_TEXT_DEFAULTS, TEXT_DEFAULTS } from '../../content-defaults';
import { undescribedFields } from '../shared';
import { productSchema } from './product';

const makeProduct = () => ({
  breadcrumbLabel: 'Ruta',
  breadcrumbHome: 'Inicio',
  breadcrumbShop: 'Tienda',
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
  mobileBar: 'labeled',
  freeShippingBadge: 'Envío gratis desde {threshold}',
  imageZoom: true,
  zoomInLabel: 'Ampliar foto',
  zoomOutLabel: 'Reducir foto',
  photoButtonLabel: 'Foto {n}/{total}',
  assurance: [{ icon: 'truck', text: 'Envío gratis en {threshold}+' }],
  relatedEyebrow: 'También',
  relatedTitle: 'Productos *relacionados*',
  relatedLinkLabel: 'Ver más',
  relatedCount: 4,
});

const REQUIRED_TEXT = [
  'breadcrumbHome',
  'breadcrumbShop',
  'flavorLegend',
  'optionLegend',
  'servingsTemplate',
  'includesTitle',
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
    const file = { ...makeProduct(), ...BUY_TEXT_DEFAULTS, orderNow: 'Ya' };
    expect(productSchema().parse(file)).toEqual(file);
  });

  it('fills in the texts of the short bar and the question when a file lacks them', () => {
    const parsed = productSchema().parse(makeProduct());
    expect(parsed).toEqual({ ...makeProduct(), ...BUY_TEXT_DEFAULTS });
  });

  it('turns the photo zoom on when the flag is missing', () => {
    const file: Record<string, unknown> = { ...makeProduct() };
    delete file.imageZoom;
    expect(productSchema().parse(file).imageZoom).toBe(true);
  });

  it('keeps the photo zoom off when the flag is false', () => {
    expect(
      productSchema().parse({ ...makeProduct(), imageZoom: false }).imageZoom,
    ).toBe(false);
  });

  it('refuses a flag that is not a yes/no', () => {
    expect(
      productSchema().safeParse({ ...makeProduct(), imageZoom: 'no' }).success,
    ).toBe(false);
  });

  it('draws the compact bar when the style is missing', () => {
    const file: Record<string, unknown> = { ...makeProduct() };
    delete file.mobileBar;
    expect(productSchema().parse(file).mobileBar).toBe('compact');
  });

  it.each(['labeled', 'compact'])('accepts the %s bar', (mobileBar) => {
    expect(
      productSchema().parse({ ...makeProduct(), mobileBar }).mobileBar,
    ).toBe(mobileBar);
  });

  it('refuses a bar style outside the two', () => {
    expect(
      productSchema().safeParse({ ...makeProduct(), mobileBar: 'floating' })
        .success,
    ).toBe(false);
  });

  it.each(REQUIRED_TEXT)('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeProduct() };
    delete file[key];
    expect(productSchema().safeParse(file).success).toBe(false);
  });

  it.each([
    'breadcrumbLabel',
    'unavailableLabel',
    'benefitsTitle',
    'quantityLabel',
    'quantityDecrease',
    'quantityIncrease',
    'zoomInLabel',
    'zoomOutLabel',
  ] as const)('gives %s its default when the file leaves it out', (key) => {
    const file: Record<string, unknown> = { ...makeProduct() };
    delete file[key];
    expect(productSchema().parse(file)[key]).toBe(
      TEXT_DEFAULTS.pages.product[key],
    );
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
