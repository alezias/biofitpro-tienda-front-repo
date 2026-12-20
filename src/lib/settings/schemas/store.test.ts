import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { storeSchema } from './store';

const makeStore = (): Settings<'store'> => ({
  kind: 'store',
  city: 'Quito, Ecuador',
  address: 'Sector San Carlos, Flavio Alfaro y Pedro de Alvarado, esquina',
  hours: 'Lunes a viernes, 9:00 a 17:00',
  tiktok: {
    handle: '@biofitpro.ec',
    url: 'https://www.tiktok.com/@biofitpro.ec',
  },
  instagram: {
    handle: '@biofitproec',
    url: 'https://www.instagram.com/biofitproec/',
  },
  linktree: 'https://linktr.ee/biofitproec',
  freeShippingThreshold: 30,
  cardSurchargePct: 6,
  healthDisclaimer:
    'Estos productos no son medicamentos ni reemplazan una alimentación equilibrada. Consulta a tu médico.',
  mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m14!2m2',
});

describe('storeSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(storeSchema().parse(makeStore())).toEqual(makeStore());
  });

  it('refuses a file that lacks any one of its keys', () => {
    const data = makeStore();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return storeSchema().safeParse(file).success;
    });
    expect(accepted).toEqual([]);
  });

  it('takes the locality and the country code, and both may be left out or empty', () => {
    const schema = storeSchema();
    expect(
      schema.safeParse({ ...makeStore(), locality: 'Quito', countryCode: 'EC' })
        .success,
    ).toBe(true);
    expect(
      schema.safeParse({ ...makeStore(), locality: '', countryCode: '' })
        .success,
    ).toBe(true);
    expect(schema.safeParse(makeStore()).success).toBe(true);
  });

  it.each(['ec', 'ECU', 'E', 'E1', ' EC'])(
    'refuses the country code %j',
    (countryCode) => {
      expect(
        storeSchema().safeParse({ ...makeStore(), countryCode }).success,
      ).toBe(false);
    },
  );

  it('refuses a threshold written as text', () => {
    expect(
      storeSchema().safeParse({ ...makeStore(), freeShippingThreshold: '30' })
        .success,
    ).toBe(false);
  });

  it.each([
    [
      'instagram',
      { ...makeStore().instagram, url: 'http://www.instagram.com/x/' },
    ],
    ['tiktok', { ...makeStore().tiktok, url: 'javascript:alert(1)' }],
  ])('refuses a %s link that is not https', (key, value) => {
    expect(
      storeSchema().safeParse({ ...makeStore(), [key]: value }).success,
    ).toBe(false);
  });

  it.each(['linktree', 'mapEmbedUrl'])(
    'refuses an http or script %s',
    (key) => {
      for (const bad of ['http://example.com/', 'javascript:alert(1)']) {
        expect(
          storeSchema().safeParse({ ...makeStore(), [key]: bad }).success,
        ).toBe(false);
      }
    },
  );

  it('refuses a link that is not a URL', () => {
    expect(
      storeSchema().safeParse({ ...makeStore(), linktree: 'linktr.ee' })
        .success,
    ).toBe(false);
  });

  it.each([undefined, '', 'https://g.page/r/abc/review'])(
    'accepts the review link %j',
    (reviewUrl) => {
      expect(
        storeSchema().safeParse({ ...makeStore(), reviewUrl }).success,
      ).toBe(true);
    },
  );

  it.each([
    'http://g.page/r/abc/review',
    'g.page/r/abc',
    'javascript:alert(1)',
  ])('refuses the review link %j', (reviewUrl) => {
    expect(storeSchema().safeParse({ ...makeStore(), reviewUrl }).success).toBe(
      false,
    );
  });

  it('describes every field', () => {
    expect(undescribedFields(storeSchema())).toEqual([]);
    expect(undescribedFields(storeSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(storeSchema().shape.city.meta()).toEqual({
      title: 'Ciudad',
      description:
        'Línea de ciudad del pie de página y del bloque de contacto.',
    });
    expect(storeSchema('en').shape.city.meta()).toEqual({
      description: 'City line of the footer and the contact block.',
    });
  });
});
