import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { routes } from '../routes';
import type { Settings } from '../settings/schema';
import {
  footerHelpLinks,
  hiddenCategoryTitle,
  type LinkContext,
  navLinks,
  socialAccount,
  storeLocation,
  storeMapEmbedUrl,
  storeMapUrl,
  unknownLinksError,
  unknownPageLinks,
} from './links';

const NO_ANCHORS: ReadonlySet<string> = new Set<string>();
const ALL_ANCHORS: ReadonlySet<string> = new Set(['faq-pagos', 'faq-envios']);
const context = (
  withCombos: boolean,
  anchors: ReadonlySet<string> = ALL_ANCHORS,
): LinkContext => ({ withCombos, anchors });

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
  nav: Settings<'header'>['nav'] = [
    { label: 'Inicio', href: '/' },
    { label: 'Tienda', href: '/tienda/' },
    { label: 'Combos', href: '/tienda/combos/' },
    { label: 'Nosotros', href: '/nosotros/' },
    { label: 'Contacto', href: '/contacto/' },
  ],
): Settings<'header'> => ({
  kind: 'header',
  nav,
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
  help: [
    { label: 'Preguntas frecuentes', href: '/#preguntas' },
    { label: 'Medios de pago', href: '/#faq-pagos' },
    { label: 'Envíos', href: '/#faq-envios' },
    { label: 'Nosotros', href: '/nosotros/' },
  ],
  contactTitle: 'Contacto',
  whatsappLabel: 'WhatsApp',
  instagramLabel: 'Instagram',
  tiktokLabel: 'TikTok',
  legalLine: '© {year}',
});

describe('navLinks', () => {
  it('shows the menu items in the order the settings give them, with their addresses', () => {
    expect(navLinks(makeHeader(), context(true))).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Combos', href: '/tienda/combos/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Contacto', href: '/contacto/' },
    ]);
  });

  it('leaves out an item to the combos page when the catalog has no combo', () => {
    expect(navLinks(makeHeader(), context(false))).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Contacto', href: '/contacto/' },
    ]);
  });

  it('shows a menu item of any label, in any position, and a full https address as written', () => {
    const header = makeHeader([
      { label: 'Proteínas', href: '/tienda/proteinas/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Guía', href: 'https://example.com/guia' },
    ]);
    expect(navLinks(header, context(false))).toEqual([
      { label: 'Proteínas', href: '/tienda/proteinas/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Guía', href: 'https://example.com/guia' },
    ]);
  });

  it('sends a link to a hidden question to the questions section, and keeps a shown one', () => {
    const header = makeHeader([
      { label: 'Pagos', href: '/#faq-pagos' },
      { label: 'Envíos', href: '/#faq-envios' },
    ]);
    expect(navLinks(header, context(false, new Set(['faq-pagos'])))).toEqual([
      { label: 'Pagos', href: '/#faq-pagos' },
      { label: 'Envíos', href: '/#preguntas' },
    ]);
  });

  it('keeps an anchor that names no question, so an anchor never hides a link', () => {
    const header = makeHeader([{ label: 'Mapa', href: '/contacto/#mapa' }]);
    expect(navLinks(header, context(false, NO_ANCHORS))).toEqual([
      { label: 'Mapa', href: '/contacto/#mapa' },
    ]);
  });

  it('draws a page address with its final slash, keeping its query and anchor', () => {
    const header = makeHeader([
      { label: 'Contacto', href: '/contacto' },
      { label: 'Proteínas', href: '/tienda/proteinas?orden=precio#top' },
      { label: 'Mapa', href: '/contacto#mapa' },
      { label: 'Guía', href: 'https://example.com/guia' },
    ]);
    expect(navLinks(header, context(false))).toEqual([
      { label: 'Contacto', href: '/contacto/' },
      { label: 'Proteínas', href: '/tienda/proteinas/?orden=precio#top' },
      { label: 'Mapa', href: '/contacto/#mapa' },
      { label: 'Guía', href: 'https://example.com/guia' },
    ]);
  });

  it('leaves out the combos page without its final slash when the catalog has no combo', () => {
    const header = makeHeader([
      { label: 'Combos', href: '/tienda/combos' },
      { label: 'Tienda', href: '/tienda' },
    ]);
    expect(navLinks(header, context(false))).toEqual([
      { label: 'Tienda', href: '/tienda/' },
    ]);
    expect(navLinks(header, context(true))).toEqual([
      { label: 'Combos', href: '/tienda/combos/' },
      { label: 'Tienda', href: '/tienda/' },
    ]);
  });
});

describe('footerHelpLinks', () => {
  it('shows the help links as the footer settings give them', () => {
    expect(footerHelpLinks(makeFooter(), context(false))).toEqual([
      { label: 'Preguntas frecuentes', href: '/#preguntas' },
      { label: 'Medios de pago', href: '/#faq-pagos' },
      { label: 'Envíos', href: '/#faq-envios' },
      { label: 'Nosotros', href: '/nosotros/' },
    ]);
  });

  it('sends a payment or shipping link to the questions section when the home page does not show it', () => {
    expect(
      footerHelpLinks(makeFooter(), context(false, new Set(['faq-pagos']))),
    ).toEqual([
      { label: 'Preguntas frecuentes', href: '/#preguntas' },
      { label: 'Medios de pago', href: '/#faq-pagos' },
      { label: 'Envíos', href: '/#preguntas' },
      { label: 'Nosotros', href: '/nosotros/' },
    ]);
  });

  it('draws a help link to a page without its final slash with the slash', () => {
    const footer = {
      ...makeFooter(),
      help: [{ label: 'Nosotros', href: '/nosotros' }],
    };
    expect(footerHelpLinks(footer, context(false))).toEqual([
      { label: 'Nosotros', href: '/nosotros/' },
    ]);
  });

  it('gives no links, and so no column, for an empty list', () => {
    expect(
      footerHelpLinks({ ...makeFooter(), help: [] }, context(false)),
    ).toEqual([]);
  });
});

describe('hiddenCategoryTitle', () => {
  it('names the hidden category a link goes to, with or without its final slash', () => {
    const hidden = [{ handle: 'omega', title: 'Omega' }];
    expect(
      hiddenCategoryTitle({ label: 'Omega', href: '/tienda/omega' }, hidden),
    ).toBe('Omega');
    expect(
      hiddenCategoryTitle({ label: 'Omega', href: '/tienda/omega/' }, hidden),
    ).toBe('Omega');
    expect(
      hiddenCategoryTitle(
        { label: 'Proteínas', href: '/tienda/proteinas' },
        hidden,
      ),
    ).toBeUndefined();
  });
});

describe('unknownPageLinks', () => {
  const pages = ['/', '/tienda/', '/nosotros/', '/buscar/'];

  it('names the links whose path is no page, and leaves the full https addresses and the anchors', () => {
    expect(
      unknownPageLinks(
        [
          { label: 'Inicio', href: '/' },
          { label: 'Nada', href: '/no-existe/' },
          { label: 'Ayuda', href: '/#preguntas' },
          { label: 'Guía', href: 'https://example.com/no-existe/' },
          { label: 'Nosotros', href: '/nosotros' },
          { label: 'Envíos', href: '/envios' },
        ],
        pages,
      ),
    ).toEqual([
      { label: 'Nada', href: '/no-existe/' },
      { label: 'Envíos', href: '/envios' },
    ]);
  });
});

describe('unknownLinksError', () => {
  it('names the item and its address, in Spanish and then in English', () => {
    expect(
      unknownLinksError([
        {
          list: 'menu',
          link: { label: 'Proteínas', href: '/no-existe/' },
        },
        {
          list: 'help',
          link: { label: 'Envíos', href: '/envios/' },
        },
      ]),
    ).toBe(
      [
        'El enlace "Proteínas" (menú principal, ajustes del encabezado) lleva a "/no-existe/", que no es una página del sitio. Corrige la dirección o quita el enlace.',
        'El enlace "Envíos" (columna de ayuda, ajustes del pie de página) lleva a "/envios/", que no es una página del sitio. Corrige la dirección o quita el enlace.',
        'The link "Proteínas" (main menu, header settings) goes to "/no-existe/", which is not a page of the site. Fix the address or remove the link.',
        'The link "Envíos" (help column, footer settings) goes to "/envios/", which is not a page of the site. Fix the address or remove the link.',
      ].join('\n'),
    );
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
  // The questions are not shown, so a question link goes to the questions section, which is a route.
  const hidden = context(true, NO_ANCHORS);
  const addresses = () =>
    [
      ...navLinks(makeHeader(), hidden),
      ...footerHelpLinks(makeFooter(), hidden),
    ].map((link) => link.href);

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
