import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { routes } from '../lib/routes';
import {
  ANNOUNCEMENT,
  CART,
  FOOTER,
  FOOTER_HELP_LINKS,
  HEADER,
  NAV_DRAWER,
  NAV_LINKS,
  PRODUCT_CARD,
  SITE,
} from './components';

/** The page file that serves each route, as a path under src/pages. */
const PAGE_FILES = new Map<string, string>([
  [routes.home(), 'index.astro'],
  [routes.shop(), 'tienda/index.astro'],
  [routes.combos(), 'tienda/[categoria].astro'],
  [routes.about(), 'nosotros.astro'],
  [routes.contact(), 'contacto.astro'],
  [routes.faq(), 'index.astro'],
]);

const linkAddresses = [...NAV_LINKS, ...FOOTER_HELP_LINKS].map((l) => l.href);

describe('component copy', () => {
  it('re-exports every shell section as a non-empty object', () => {
    for (const section of [
      SITE,
      ANNOUNCEMENT,
      HEADER,
      FOOTER,
      CART,
      NAV_DRAWER,
      PRODUCT_CARD,
    ])
      expect(Object.keys(section).length).toBeGreaterThan(0);
  });

  it('builds the main links from the routes, in header order', () => {
    expect(NAV_LINKS).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Combos', href: '/tienda/combos/' },
      { label: 'Nosotros', href: '/nosotros/' },
      { label: 'Contacto', href: '/contacto/' },
    ]);
  });

  it('points the help links at the questions on the home page and at Nosotros', () => {
    expect(FOOTER_HELP_LINKS).toEqual([
      { label: 'Preguntas frecuentes', href: '/#preguntas' },
      { label: 'Medios de pago', href: '/#preguntas' },
      { label: 'Envíos', href: '/#preguntas' },
      { label: 'Nosotros', href: '/nosotros/' },
    ]);
  });
});

describe('header and footer links', () => {
  it('has no link address that is not a route', () => {
    const known = new Set(PAGE_FILES.keys());
    expect(linkAddresses.filter((href) => !known.has(href))).toEqual([]);
  });

  it('has a page file in src/pages for the page of each link', () => {
    const missing = linkAddresses
      .map((href) => PAGE_FILES.get(href))
      .filter(
        (file) =>
          file === undefined ||
          !existsSync(new URL(`../pages/${file}`, import.meta.url)),
      );
    expect(missing).toEqual([]);
  });
});
