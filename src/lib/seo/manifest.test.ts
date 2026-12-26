import { describe, expect, it } from 'vitest';
import { BRAND_COLOR, THEME_COLOR } from './brand';
import { SHORT_NAME_LENGTH, webManifest } from './manifest';

const site = { name: 'BioFitPro' };
const store = {
  city: 'Quito, Ecuador',
  countryCode: 'EC',
  businessLine: 'nutrición deportiva y suplementos',
};

describe('webManifest', () => {
  it('builds the whole manifest from the site name, the city and the country code', () => {
    expect(webManifest(site, store)).toEqual({
      name: 'BioFitPro EC',
      short_name: 'BioFitPro',
      description:
        'Tienda en línea de BioFitPro EC: nutrición deportiva y suplementos, Quito, Ecuador.',
      lang: 'es',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: THEME_COLOR.light,
      theme_color: BRAND_COLOR,
      icons: [
        {
          src: '/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    });
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])(
    'uses the store name alone when the country code is %s',
    (_, countryCode) => {
      const manifest = webManifest(site, { ...store, countryCode });
      expect(manifest.name).toBe('BioFitPro');
      expect(manifest.description).toBe(
        'Tienda en línea de BioFitPro: nutrición deportiva y suplementos, Quito, Ecuador.',
      );
    },
  );

  it('follows a rename and another city', () => {
    const manifest = webManifest({ name: 'Otra Tienda' }, { city: 'Cuenca' });
    expect(manifest.name).toBe('Otra Tienda');
    expect(manifest.short_name).toBe('Otra Tienda');
    expect(manifest.description).toBe(
      'Tienda en línea de Otra Tienda, Cuenca.',
    );
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('names no line of business when the setting is %s', (_, businessLine) => {
    const manifest = webManifest(site, { ...store, businessLine });
    expect(manifest.description).toBe(
      'Tienda en línea de BioFitPro EC, Quito, Ecuador.',
    );
  });

  it.each([
    ['a name of exactly 12 characters', 'Doce letras!', 'Doce letras!'],
    ['a name of 13 characters', 'Trece letras!', 'Trece letras'],
    ['a long name', 'Nutrición Deportiva Ecuador', 'Nutrición De'],
  ])(
    'keeps the short name within %i characters for %s',
    (_, name, expected) => {
      const manifest = webManifest({ name }, store);
      expect(manifest.short_name).toBe(expected);
      expect([...manifest.short_name].length).toBeLessThanOrEqual(
        SHORT_NAME_LENGTH,
      );
    },
  );

  it('hands out its own icon objects, so an edit does not reach the next manifest', () => {
    const first = webManifest(site, store);
    const icon = first.icons[0];
    if (icon) icon.src = '/edited.png';
    expect(webManifest(site, store).icons[0]?.src).toBe('/icon-192.png');
  });
});
