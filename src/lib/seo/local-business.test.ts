import { describe, expect, it } from 'vitest';
import { localBusinessJsonLd, openingHoursText } from './local-business';
import { serializeJsonLd } from './product-jsonld';

const SITE = new URL('https://tienda.example');

const STORE = {
  city: 'Quito, Ecuador',
  address: 'Sector San Carlos, Flavio Alfaro y Pedro de Alvarado, esquina',
  hours: 'Lunes a viernes, 9:00 a 17:00',
  instagram: {
    handle: '@biofitproec',
    url: 'https://www.instagram.com/biofitproec/',
  },
  tiktok: {
    handle: '@biofitpro.ec',
    url: 'https://www.tiktok.com/@biofitpro.ec',
  },
};

describe('localBusinessJsonLd', () => {
  it('leaves out the street, the hours, the profiles and the map when the store has none', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { city: 'Quito, Ecuador' },
      siteUrl: SITE,
    });
    expect(data).toStrictEqual({
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: 'BioFitPro',
      url: 'https://tienda.example/',
      address: { '@type': 'PostalAddress', addressLocality: 'Quito, Ecuador' },
    });
  });

  it('leaves out the address when the store has no city and no street', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { city: '' },
      siteUrl: SITE,
    });
    expect(data).not.toHaveProperty('address');
  });

  it('gives the profiles of the accounts the store has, and no others', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, instagram: undefined },
      siteUrl: SITE,
    });
    expect(data.sameAs).toStrictEqual(['https://www.tiktok.com/@biofitpro.ec']);
  });

  it('leaves out the profiles when neither account is set, even with an empty handle', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: {
        ...STORE,
        instagram: { handle: '', url: '' },
        tiktok: undefined,
      },
      siteUrl: SITE,
    });
    expect(data).not.toHaveProperty('sameAs');
  });

  it('gives the map coordinates only when both are set', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, location: { lat: -0.1 } },
      siteUrl: SITE,
    });
    expect(data).not.toHaveProperty('geo');
  });

  it('parses and matches the settings', () => {
    const text = serializeJsonLd(
      localBusinessJsonLd({
        name: 'BioFitPro',
        store: STORE,
        phone: '593986424406',
        siteUrl: SITE,
        logoUrl: 'https://tienda.example/_astro/logo.abc.png',
      }),
    );
    expect(JSON.parse(text)).toStrictEqual({
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: 'BioFitPro',
      url: 'https://tienda.example/',
      logo: 'https://tienda.example/_astro/logo.abc.png',
      telephone: '+593986424406',
      address: {
        '@type': 'PostalAddress',
        streetAddress: STORE.address,
        addressLocality: 'Quito, Ecuador',
      },
      openingHours: 'Mo-Fr 09:00-17:00',
      sameAs: [
        'https://www.instagram.com/biofitproec/',
        'https://www.tiktok.com/@biofitpro.ec',
      ],
    });
  });

  it('gives the locality and the country code as their own address parts', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, locality: 'Quito', countryCode: 'EC' },
      siteUrl: SITE,
    });
    expect(data.address).toStrictEqual({
      '@type': 'PostalAddress',
      streetAddress: STORE.address,
      addressLocality: 'Quito',
      addressCountry: 'EC',
    });
    const other = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, locality: 'Bogotá', countryCode: 'CO' },
      siteUrl: SITE,
    });
    expect(other.address?.addressCountry).toBe('CO');
    expect(other.address?.addressLocality).toBe('Bogotá');
  });

  it('writes an address from the street address alone', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, city: '' },
      siteUrl: SITE,
    });
    expect(data.address).toStrictEqual({
      '@type': 'PostalAddress',
      streetAddress: STORE.address,
    });
  });

  it('falls back to the city line when the locality is empty, and leaves out an empty country code', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, locality: '', countryCode: '' },
      siteUrl: SITE,
    });
    expect(data.address).toStrictEqual({
      '@type': 'PostalAddress',
      streetAddress: STORE.address,
      addressLocality: 'Quito, Ecuador',
    });
  });

  it('writes an address from the country code alone', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, address: '', city: '', countryCode: 'EC' },
      siteUrl: SITE,
    });
    expect(data.address).toStrictEqual({
      '@type': 'PostalAddress',
      addressCountry: 'EC',
    });
  });

  it('writes the map coordinates as geo when the store has a location', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: {
        ...STORE,
        location: { lat: -0.123863052834484, lng: -78.50218741618566 },
      },
      siteUrl: SITE,
    });
    expect(data.geo).toStrictEqual({
      '@type': 'GeoCoordinates',
      latitude: -0.123863052834484,
      longitude: -78.50218741618566,
    });
  });

  it('leaves out geo when the store has no location', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: { ...STORE, location: undefined },
      siteUrl: SITE,
    });
    expect(data).not.toHaveProperty('geo');
  });

  it('omits every field the settings do not have', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: {
        city: '',
        address: '',
        hours: 'Atendemos cuando podemos',
        instagram: { handle: '', url: '' },
        tiktok: { handle: '', url: '' },
      },
      siteUrl: SITE,
    });
    expect(JSON.parse(serializeJsonLd(data))).toStrictEqual({
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: 'BioFitPro',
      url: 'https://tienda.example/',
    });
  });

  it('keeps the address parts that are set and the one social profile that is set', () => {
    const data = localBusinessJsonLd({
      name: 'BioFitPro',
      store: {
        ...STORE,
        address: '',
        tiktok: { handle: '', url: '' },
      },
      phone: '',
      siteUrl: SITE,
    });
    expect(data.address).toStrictEqual({
      '@type': 'PostalAddress',
      addressLocality: 'Quito, Ecuador',
    });
    expect(data.sameAs).toStrictEqual([
      'https://www.instagram.com/biofitproec/',
    ]);
    expect(data).not.toHaveProperty('telephone');
    expect(data).not.toHaveProperty('logo');
  });

  it('cannot close the script element through a store field', () => {
    const text = serializeJsonLd(
      localBusinessJsonLd({
        name: '</script><b>',
        store: STORE,
        siteUrl: SITE,
      }),
    );
    expect(text).not.toContain('</script>');
    expect(JSON.parse(text).name).toBe('</script><b>');
  });
});

describe('openingHoursText', () => {
  it.each([
    ['Lunes a viernes, 9:00 a 17:00', 'Mo-Fr 09:00-17:00'],
    ['  lunes a sábado, 08:30 a 18:45 ', 'Mo-Sa 08:30-18:45'],
    ['Sábado, 10:00 a 14:00', 'Sa 10:00-14:00'],
    ['Miércoles a domingo, 0:00 a 23:59', 'We-Su 00:00-23:59'],
    ['Martes a martes, 9:00 a 17:00', 'Tu 09:00-17:00'],
    ['Jueves a sábado, 9:00 a 17:00', 'Th-Sa 09:00-17:00'],
    ['Lunes a viernes, 9:00 a 9:30', 'Mo-Fr 09:00-09:30'],
  ])('maps %j to %j', (line, expected) => {
    expect(openingHoursText(line)).toBe(expected);
  });

  it.each([
    'Lunes a viernes de 9 a 17',
    'Lunes a viernes, 9:00 a 17:00 y sábados con cita',
    'Lunes a viernes, 9:00 a 17:00, sábado, 9:00 a 12:00',
    'Viernes a lunes, 9:00 a 17:00',
    'Lunesdía a viernes, 9:00 a 17:00',
    'Lunes a viernes, 17:00 a 9:00',
    'Lunes a viernes, 9:00 a 9:00',
    'Lunes a viernes, 9:00 a 24:00',
    'Lunes a viernes, 9:60 a 17:00',
    'Lunes a viernes, 9:00 a 17:60',
    'Lunes a viernes, 9:5 a 17:00',
    'Lunes a viernes, 9:00 a 17:5',
    'Lunes a viernes, 9:45 a 9:30',
    'Lunes a viernes, 25:00 a 26:00',
    '',
  ])('does not map %j', (line) => {
    expect(openingHoursText(line)).toBeUndefined();
  });
});
