import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { routes } from '../routes';
import type { Settings } from '../settings/schema';
import {
  footerHelpLinks,
  navLinks,
  socialAccount,
  storeLocation,
  storeMapEmbedUrl,
  storeMapUrl,
} from './links';

/** The page file that serves each route, as a path under src/pages. */
const PAGE_FILES = new Map<string, string>([
  [routes.home(), 'index.astro'],
  [routes.shop(), 'tienda/index.astro'],
  [routes.combos(), 'tienda/[categoria].astro'],
  [routes.about(), 'nosotros.astro'],
  [routes.contact(), 'contacto.astro'],
  [routes.faq(), 'index.astro'],
]);

const makeHeader = (
  nav: Partial<Settings<'header'>['nav']> = {},
): Settings<'header'> => ({
  kind: 'header',
  nav: {
    home: 'Inicio',
    shop: 'Tienda',
    combos: 'Combos',
    about: 'Nosotros',
    contact: 'Contacto',
    ...nav,
  },
  whatsappLabel: 'WhatsApp',
  skipLabel: 'Saltar al contenido',
  aria: {
    logo: 'Ir al inicio',
    nav: 'Principal',
    cart: 'Carrito',
    menu: 'Menú',
  },
  theme: { toLight: 'Modo claro', toDark: 'Modo oscuro' },
});

const makeFooter = (): Settings<'footer'> => ({
  kind: 'footer',
  tagline: 'Lema',
  whatsappButton: 'Pedir',
  shopTitle: 'Tienda',
  shopAllLabel: 'Ver toda la tienda',
  helpTitle: 'Ayuda',
  help: {
    faq: 'Preguntas frecuentes',
    payment: 'Medios de pago',
    shipping: 'Envíos',
    about: 'Nosotros',
  },
  contactTitle: 'Contacto',
  whatsappLabel: 'WhatsApp',
  instagramLabel: 'Instagram',
  tiktokLabel: 'TikTok',
  legalLine: '© {year}',
});

describe('navLinks', () => {
  it('builds the main links from the header labels and the routes, in header order', () => {
    expect(navLinks(makeHeader(), true)).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Combos', href: '/tienda/combos/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Contacto', href: '/contacto/' },
    ]);
  });

  it('leaves the combos link out when the catalog has no combo', () => {
    expect(navLinks(makeHeader(), false)).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Contacto', href: '/contacto/' },
    ]);
  });

  it('takes each label from the settings, not from a literal', () => {
    expect(navLinks(makeHeader({ home: 'Home' }), true)[0]).toEqual({
      label: 'Home',
      href: '/',
    });
  });
});

describe('footerHelpLinks', () => {
  it('points the help links at the questions on the home page and at Nosotros', () => {
    expect(footerHelpLinks(makeFooter())).toEqual([
      { label: 'Preguntas frecuentes', href: '/#preguntas' },
      { label: 'Medios de pago', href: '/#preguntas' },
      { label: 'Envíos', href: '/#preguntas' },
      { label: 'Nosotros', href: '/nosotros/' },
    ]);
  });

  it('opens the payment and shipping questions when the home page shows them', () => {
    expect(
      footerHelpLinks(makeFooter(), new Set(['faq-pagos', 'faq-envios'])),
    ).toEqual([
      { label: 'Preguntas frecuentes', href: '/#preguntas' },
      { label: 'Medios de pago', href: '/#faq-pagos' },
      { label: 'Envíos', href: '/#faq-envios' },
      { label: 'Nosotros', href: '/nosotros/' },
    ]);
  });

  it('keeps the questions section for a question the home page does not show', () => {
    expect(footerHelpLinks(makeFooter(), new Set(['faq-pagos']))).toEqual([
      { label: 'Preguntas frecuentes', href: '/#preguntas' },
      { label: 'Medios de pago', href: '/#faq-pagos' },
      { label: 'Envíos', href: '/#preguntas' },
      { label: 'Nosotros', href: '/nosotros/' },
    ]);
  });
});

describe('storeMapUrl', () => {
  it('searches the map for the address and the city, joined by a comma', () => {
    expect(storeMapUrl('Av. 10 de Agosto', 'Quito')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Av.%2010%20de%20Agosto%2C%20Quito',
    );
  });

  it('encodes the characters that would end the query early', () => {
    expect(storeMapUrl('A & B #1', 'Quito, Ecuador')).toBe(
      'https://www.google.com/maps/search/?api=1&query=A%20%26%20B%20%231%2C%20Quito%2C%20Ecuador',
    );
  });

  it('asks for the directions to the coordinates when the store has a location', () => {
    expect(
      storeMapUrl('Av. 10 de Agosto', 'Quito', {
        lat: -0.123863052834484,
        lng: -78.50218741618566,
      }),
    ).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-0.123863052834484,-78.50218741618566',
    );
  });

  it('searches for the address when the location is missing', () => {
    expect(storeMapUrl('Av. 10 de Agosto', 'Quito', undefined)).toBe(
      'https://www.google.com/maps/search/?api=1&query=Av.%2010%20de%20Agosto%2C%20Quito',
    );
  });
});

describe('storeMapEmbedUrl', () => {
  const FALLBACK = 'https://www.google.com/maps/embed?pb=1';

  it('embeds the pin on the coordinates, with no key, when the store has a location', () => {
    expect(
      storeMapEmbedUrl(
        { lat: -0.123863052834484, lng: -78.50218741618566 },
        FALLBACK,
      ),
    ).toBe(
      'https://www.google.com/maps?q=-0.123863052834484,-78.50218741618566&output=embed',
    );
  });

  it('keeps the embed link of the settings when the location is missing', () => {
    expect(storeMapEmbedUrl(undefined, FALLBACK)).toBe(FALLBACK);
  });

  it('has no map when neither a location nor an embed link is set', () => {
    expect(storeMapEmbedUrl(undefined, undefined)).toBeUndefined();
    expect(storeMapEmbedUrl(undefined, '')).toBeUndefined();
  });

  it('ignores a location with one coordinate and uses the embed link', () => {
    expect(storeMapEmbedUrl({ lat: -0.1 }, FALLBACK)).toBe(FALLBACK);
  });

  it('embeds a location at the equator and the meridian, where a coordinate is zero', () => {
    expect(storeMapEmbedUrl({ lat: 0, lng: 0 }, FALLBACK)).toBe(
      'https://www.google.com/maps?q=0,0&output=embed',
    );
  });
});

describe('storeMapUrl without a map link', () => {
  it('has no directions with neither an address nor a location', () => {
    expect(storeMapUrl(undefined, 'Quito')).toBeUndefined();
    expect(storeMapUrl('', 'Quito', { lat: -0.1 })).toBeUndefined();
  });

  it('routes to the coordinates when there is no address', () => {
    expect(storeMapUrl(undefined, 'Quito', { lat: 1, lng: 2 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=1,2',
    );
  });
});

describe('storeLocation', () => {
  it('gives the point when both coordinates are set, zero included', () => {
    expect(storeLocation({ lat: 0, lng: -78.5 })).toEqual({
      lat: 0,
      lng: -78.5,
    });
  });

  it.each([
    ['no coordinate', {}],
    ['only a latitude', { lat: -0.1 }],
    ['only a longitude', { lng: -78.5 }],
    ['no location', undefined],
  ])('gives nothing with %s', (_, location) => {
    expect(storeLocation(location)).toBeUndefined();
  });
});

describe('socialAccount', () => {
  it('gives the account when its handle and its link are both set', () => {
    expect(
      socialAccount({
        handle: '@biofitpro.ec',
        url: 'https://www.tiktok.com/@biofitpro.ec',
      }),
    ).toEqual({
      handle: '@biofitpro.ec',
      url: 'https://www.tiktok.com/@biofitpro.ec',
    });
  });

  it.each([
    ['no account', undefined],
    ['an empty account', {}],
    ['an empty handle and link', { handle: '', url: '' }],
    ['only a handle', { handle: '@x' }],
    ['only a link', { url: 'https://www.tiktok.com/@x' }],
  ])('gives nothing for %s', (_, account) => {
    expect(socialAccount(account)).toBeUndefined();
  });
});

describe('header and footer links', () => {
  const addresses = () =>
    [...navLinks(makeHeader(), true), ...footerHelpLinks(makeFooter())].map(
      (link) => link.href,
    );

  it('has no link address that is not a route', () => {
    const known = new Set(PAGE_FILES.keys());
    expect(addresses().filter((href) => !known.has(href))).toEqual([]);
  });

  it('has a page file in src/pages for the page of each link', () => {
    const missing = addresses()
      .map((href) => PAGE_FILES.get(href))
      .filter(
        (file) =>
          file === undefined ||
          !existsSync(new URL(`../../pages/${file}`, import.meta.url)),
      );
    expect(missing).toEqual([]);
  });
});
