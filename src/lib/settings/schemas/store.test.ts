import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { storeSchema } from './store';

const makeStore = (): Settings<'store'> => ({
  kind: 'store',
  city: 'Quito, Ecuador',
  phone: '593986424406',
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
    const optional = [
      'address',
      'hours',
      'tiktok',
      'instagram',
      'linktree',
      'mapEmbedUrl',
      'healthDisclaimer',
      'freeShippingThreshold',
      'cardSurchargePct',
    ];
    const accepted = Object.keys(data).filter((key) => {
      if (optional.includes(key)) return false;
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return storeSchema().safeParse(file).success;
    });
    expect(accepted).toEqual([]);
  });

  it.each([
    'address',
    'hours',
    'tiktok',
    'instagram',
    'linktree',
    'mapEmbedUrl',
  ] as const)('may leave out %s', (key) => {
    const { [key]: _gone, ...without } = makeStore();
    expect(storeSchema().safeParse(without).success).toBe(true);
  });

  it('may leave out the map location too, and takes an empty group as not set', () => {
    const { location: _none, ...without } = makeStore();
    expect(storeSchema().safeParse(without).success).toBe(true);
    expect(
      storeSchema().safeParse({ ...makeStore(), location: {} }).success,
    ).toBe(true);
  });

  it.each(['address', 'hours', 'linktree', 'mapEmbedUrl'] as const)(
    'reads an empty %s as not set',
    (key) => {
      expect(
        storeSchema().safeParse({ ...makeStore(), [key]: '' }).success,
      ).toBe(true);
    },
  );

  it.each([
    ['handle and link both empty', { handle: '', url: '' }],
    ['no handle and no link', {}],
  ])('takes a social account with %s as not set', (_, tiktok) => {
    expect(storeSchema().safeParse({ ...makeStore(), tiktok }).success).toBe(
      true,
    );
  });

  it.each([
    ['only a handle', { handle: '@biofitpro.ec' }],
    ['only a link', { url: 'https://www.tiktok.com/@biofitpro.ec' }],
    ['a handle with an empty link', { handle: '@x', url: '' }],
  ])('refuses a social account with %s', (_, tiktok) => {
    expect(storeSchema().safeParse({ ...makeStore(), tiktok }).success).toBe(
      false,
    );
  });

  it.each([
    [
      'es',
      'Escribe los dos datos del grupo, o deja los dos vacíos: con uno solo no se muestra nada.',
    ],
    [
      'en',
      'Fill in both values of the group, or leave both empty: with only one, nothing is shown.',
    ],
  ] as const)('words a half-filled account in %s', (language, text) => {
    const result = storeSchema(language).safeParse({
      ...makeStore(),
      tiktok: { handle: '@x' },
    });
    expect(
      result.error?.issues.map((i) => [i.path.join('.'), i.message]),
    ).toEqual([['tiktok', text]]);
  });

  it('refuses a map location with one coordinate, and takes none as not set', () => {
    expect(
      storeSchema().safeParse({ ...makeStore(), location: { lng: -78.5 } })
        .success,
    ).toBe(false);
    expect(
      storeSchema().safeParse({ ...makeStore(), location: { lat: 0, lng: 0 } })
        .success,
    ).toBe(true);
  });

  it.each([
    ['address', 'Vacía: desaparecen la tarjeta de dirección del contacto'],
    ['hours', 'Vacía: desaparecen la tarjeta de horario'],
    ['tiktok', 'Vacía (usuario y enlace): desaparecen la tarjeta de TikTok'],
    ['mapEmbedUrl', 'Vacío, sin ubicación: no hay mapa'],
  ] as const)(
    'says in Spanish what disappears when the %s is empty',
    (key, text) => {
      expect(storeSchema().shape[key].meta()?.description).toContain(text);
    },
  );

  it.each([
    ['address', 'Empty: the address card and the footer address are gone'],
    ['hours', 'Empty: the hours card and the footer line are gone'],
    ['tiktok', 'Empty (handle and link): the TikTok card on the contact page'],
    ['mapEmbedUrl', 'Empty, with no location: there is no map'],
  ] as const)(
    'says in English what disappears when the %s is empty',
    (key, text) => {
      expect(storeSchema('en').shape[key].meta()?.description).toContain(text);
    },
  );

  it('may leave out the health notice, the line of business and the order prefix', () => {
    const { healthDisclaimer: _gone, ...without } = makeStore();
    expect(storeSchema().safeParse(without).success).toBe(true);
    expect(
      storeSchema().safeParse({
        ...without,
        healthDisclaimer: '',
        businessLine: '',
        orderPrefix: '',
      }).success,
    ).toBe(true);
  });

  it.each(['A', 'BF', 'MAD', 'TIENDA', 'A1'])(
    'accepts the order prefix %j',
    (orderPrefix) => {
      expect(
        storeSchema().safeParse({ ...makeStore(), orderPrefix }).success,
      ).toBe(true);
    },
  );

  it.each(['bf', 'BF-', 'TIENDAS', 'B F', ' BF', 'Ñ'])(
    'refuses the order prefix %j',
    (orderPrefix) => {
      expect(
        storeSchema().safeParse({ ...makeStore(), orderPrefix }).success,
      ).toBe(false);
    },
  );

  it.each([
    ['a plus sign', '+593986424406'],
    ['spaces', '593 98 642 4406'],
    ['seven digits', '1234567'],
    ['sixteen digits', '1'.repeat(16)],
    ['empty', ''],
  ])('refuses a phone with %s', (_, phone) => {
    expect(storeSchema().safeParse({ ...makeStore(), phone }).success).toBe(
      false,
    );
  });

  it.each(['12345678', '1'.repeat(15)])('accepts the phone %s', (phone) => {
    expect(storeSchema().safeParse({ ...makeStore(), phone }).success).toBe(
      true,
    );
  });

  it('says in both languages that the phone also receives the WhatsApp orders', () => {
    expect(storeSchema().shape.phone.meta()?.description).toContain(
      'También recibe los pedidos por WhatsApp, salvo que los ajustes de WhatsApp indiquen otro número.',
    );
    expect(storeSchema('en').shape.phone.meta()?.description).toContain(
      'Also receives the WhatsApp orders, unless the WhatsApp settings name another number.',
    );
  });

  it.each(['city', 'locality', 'address', 'mapEmbedUrl'] as const)(
    'says in both languages that the %s changes together with the rest of the location',
    (key) => {
      expect(storeSchema().shape[key].meta()?.description).toContain(
        'Dirección, ciudad, localidad y ubicación en el mapa cambian juntos.',
      );
      expect(storeSchema('en').shape[key].meta()?.description).toContain(
        'Address, city, locality and map location change together.',
      );
    },
  );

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

  it.each([
    ['es', 'Usa dos letras mayúsculas, como EC para Ecuador.'],
    ['en', 'Use two capital letters, such as EC for Ecuador.'],
  ] as const)('words a country code in %s', (language, text) => {
    const result = storeSchema(language).safeParse({
      ...makeStore(),
      countryCode: 'ec',
    });
    expect(
      result.error?.issues.map((i) => [i.path.join('.'), i.message]),
    ).toEqual([['countryCode', text]]);
  });

  it.each([
    ['es', 'Usa de 1 a 6 letras mayúsculas o números, sin guion.'],
    ['en', 'Use 1 to 6 capital letters or digits, with no hyphen.'],
  ] as const)('words an order prefix in %s', (language, text) => {
    const result = storeSchema(language).safeParse({
      ...makeStore(),
      orderPrefix: 'bf-',
    });
    expect(
      result.error?.issues.map((i) => [i.path.join('.'), i.message]),
    ).toEqual([['orderPrefix', text]]);
  });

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

  it.each([
    ['a latitude above 90', { lat: 91, lng: 0 }],
    ['a latitude below -90', { lat: -91, lng: 0 }],
    ['a longitude above 180', { lat: 0, lng: 181 }],
    ['a longitude below -180', { lat: 0, lng: -181 }],
    ['a latitude written as text', { lat: '-0.12', lng: -78.5 }],
    ['a longitude written as text', { lat: -0.12, lng: '-78.5' }],
    ['no longitude', { lat: -0.12 }],
  ])('refuses a location with %s', (_, location) => {
    expect(storeSchema().safeParse({ ...makeStore(), location }).success).toBe(
      false,
    );
  });

  it.each([
    { lat: 90, lng: 180 },
    { lat: -90, lng: -180 },
    { lat: -0.123863052834484, lng: -78.50218741618566 },
  ])('accepts the location %j', (location) => {
    expect(storeSchema().safeParse({ ...makeStore(), location }).success).toBe(
      true,
    );
  });

  it('says in both languages where the map location comes from', () => {
    expect(storeSchema().shape.location.meta()?.description).toContain(
      'Copia desde Google Maps: clic derecho sobre el marcador.',
    );
    expect(storeSchema('en').shape.location.meta()?.description).toContain(
      'Copy from Google Maps: right-click the pin.',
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
        'Línea de ciudad del pie de página y del bloque de contacto; el sitio la usa también donde un texto escribe {city}. Dirección, ciudad, localidad y ubicación en el mapa cambian juntos.',
    });
    expect(storeSchema('en').shape.city.meta()).toEqual({
      description:
        'City line of the footer and the contact block; also what the placeholder {city} shows in copy. Address, city, locality and map location change together.',
    });
  });
});

describe('storeSchema without free shipping or a card surcharge', () => {
  const fields = ['freeShippingThreshold', 'cardSurchargePct'] as const;

  it.each(fields)(
    'reads a missing, empty or empty-group %s as not set',
    (key) => {
      const { [key]: _gone, ...without } = makeStore();
      for (const data of [
        without,
        { ...without, [key]: '' },
        { ...without, [key]: {} },
      ]) {
        const result = storeSchema().safeParse(data);
        expect(result.success).toBe(true);
        expect(result.data?.[key]).toBeUndefined();
      }
    },
  );

  it.each(fields)('keeps a %s of 0, which is a value', (key) => {
    expect(storeSchema().parse({ ...makeStore(), [key]: 0 })[key]).toBe(0);
  });

  it.each(fields)('refuses a %s below 0, as text, null or a list', (key) => {
    for (const bad of [-1, '30', null, []]) {
      expect(
        storeSchema().safeParse({ ...makeStore(), [key]: bad }).success,
      ).toBe(false);
    }
  });

  it.each(fields)('says in both languages what an empty %s changes', (key) => {
    expect(storeSchema().shape[key].meta()?.description).toContain(
      'Vacío: la tienda no',
    );
    expect(storeSchema('en').shape[key].meta()?.description).toContain(
      'Empty: the store',
    );
  });
});
