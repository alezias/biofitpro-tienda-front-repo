import { describe, expect, it } from 'vitest';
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
  THANKS_MODAL,
} from './components';

describe('component copy', () => {
  it('re-exports every shell section as a non-empty object', () => {
    for (const section of [
      SITE,
      ANNOUNCEMENT,
      HEADER,
      FOOTER,
      THANKS_MODAL,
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
