import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { productCardSchema } from './product-card';

const makeProductCard = (): Settings<'product-card'> => ({
  kind: 'product-card',
  addLabel: 'Agregar',
  chooseFlavorLabel: 'Elegir sabor',
  chooseOptionLabel: 'Elegir opción',
  chooseShortLabel: 'Elegir',
  ariaAdd: 'Agregar {title} al carrito',
  ariaChoose: 'Elegir opciones de {title}',
  ariaSoldOut: '{title}: agotado',
  fromLabel: 'Desde',
  brandFallback: '{store}',
  badges: {
    combo: 'Combo',
    oferta: 'Oferta',
    envio: 'Envío gratis',
    agotado: 'Agotado',
  },
  counts: {
    flavor: { one: '{n} sabor', many: '{n} sabores' },
    option: { one: '{n} opción', many: '{n} opciones' },
    product: { one: '{n} producto', many: '{n} productos' },
    more: '+{n}',
  },
});

describe('productCardSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(productCardSchema().parse(makeProductCard())).toEqual(
      makeProductCard(),
    );
  });

  it('refuses a file that lacks any one of its keys, but the brand fallback', () => {
    const data = makeProductCard();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return productCardSchema().safeParse(file).success;
    });
    // The texts with a default in src/lib/content-defaults.ts may be left out, as the brand fallback may.
    expect(accepted).toEqual([
      'ariaAdd',
      'ariaChoose',
      'ariaSoldOut',
      'brandFallback',
    ]);
  });

  it('fills a missing brand fallback with the store placeholder, and keeps an empty one', () => {
    const file: Record<string, unknown> = { ...makeProductCard() };
    delete file.brandFallback;
    expect(productCardSchema().parse(file).brandFallback).toBe('{store}');
    expect(
      productCardSchema().parse({ ...makeProductCard(), brandFallback: '' })
        .brandFallback,
    ).toBe('');
  });

  it.each([
    'addLabel',
    'chooseFlavorLabel',
    'chooseOptionLabel',
    'chooseShortLabel',
    'ariaAdd',
    'ariaChoose',
    'ariaSoldOut',
    'fromLabel',
  ])('refuses an empty %s', (key) => {
    expect(
      productCardSchema().safeParse({ ...makeProductCard(), [key]: '' })
        .success,
    ).toBe(false);
  });

  it('refuses an empty count of the products left out of a combo', () => {
    const card = makeProductCard();
    expect(
      productCardSchema().safeParse({
        ...card,
        counts: { ...card.counts, more: '' },
      }).success,
    ).toBe(false);
  });

  it.each(['combo', 'oferta', 'envio', 'agotado'])(
    'refuses an empty %s badge, and a missing one',
    (key) => {
      const card = makeProductCard();
      expect(
        productCardSchema().safeParse({
          ...card,
          badges: { ...card.badges, [key]: '' },
        }).success,
      ).toBe(false);
      const badges: Record<string, unknown> = { ...card.badges };
      delete badges[key];
      expect(productCardSchema().safeParse({ ...card, badges }).success).toBe(
        false,
      );
    },
  );

  it.each(['flavor', 'option', 'product'] as const)(
    'refuses a %s count with an empty or missing form',
    (key) => {
      const card = makeProductCard();
      for (const form of ['one', 'many'] as const) {
        expect(
          productCardSchema().safeParse({
            ...card,
            counts: {
              ...card.counts,
              [key]: { ...card.counts[key], [form]: '' },
            },
          }).success,
        ).toBe(false);
        const count: Record<string, unknown> = { ...card.counts[key] };
        delete count[form];
        expect(
          productCardSchema().safeParse({
            ...card,
            counts: { ...card.counts, [key]: count },
          }).success,
        ).toBe(false);
      }
    },
  );

  it('describes every field', () => {
    expect(undescribedFields(productCardSchema())).toEqual([]);
    expect(undescribedFields(productCardSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(productCardSchema().shape.fromLabel.meta()).toEqual({
      title: 'Precio desde',
      description:
        'Palabra antes del precio cuando las opciones cuestan más que el precio más bajo. Ej.: "Desde".',
    });
    expect(productCardSchema('en').shape.fromLabel.meta()).toEqual({
      description:
        'Word before the price when the options cost more than the lowest price, e.g. "Desde".',
    });
  });
});
