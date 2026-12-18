import { describe, expect, it } from 'vitest';
import {
  COMBOS_SEGMENT,
  CONTACT_MAP_ANCHOR,
  comboSegmentCollisions,
  currentNavHref,
  routes,
} from './routes';

const NAV_HREFS = [
  routes.home(),
  routes.shop(),
  routes.combos(),
  routes.about(),
  routes.contact(),
];

describe('currentNavHref', () => {
  it.each([
    ['/', '/'],
    ['/tienda/', '/tienda/'],
    ['/tienda/apparel/', '/tienda/'],
    ['/producto/focus-cap/', '/tienda/'],
    ['/tienda/combos/', '/tienda/combos/'],
    ['/nosotros/', '/nosotros/'],
    ['/contacto/', '/contacto/'],
  ])('marks the link of %s as %s', (path, href) => {
    expect(currentNavHref(path, NAV_HREFS)).toBe(href);
  });

  it.each([
    ['/tiendas/'],
    ['/productos/focus-cap/'],
    ['/nosotros'],
    ['/x'],
    ['/404/'],
  ])('marks no link for %s', (path) => {
    expect(currentNavHref(path, NAV_HREFS)).toBeUndefined();
  });
});

describe('routes', () => {
  it('builds each fixed address, with a trailing slash', () => {
    expect(routes.home()).toBe('/');
    expect(routes.shop()).toBe('/tienda/');
    expect(routes.combos()).toBe('/tienda/combos/');
    expect(routes.about()).toBe('/nosotros/');
    expect(routes.contact()).toBe('/contacto/');
    expect(routes.faq()).toBe('/#preguntas');
    expect(routes.contactMap()).toBe('/contacto/#mapa');
  });

  it('points the map address at the contact page and the map anchor', () => {
    expect(CONTACT_MAP_ANCHOR).toBe('mapa');
    expect(routes.contactMap()).toBe(
      `${routes.contact()}#${CONTACT_MAP_ANCHOR}`,
    );
  });

  it('builds a category and a product address from the handle', () => {
    expect(routes.category('apparel')).toBe('/tienda/apparel/');
    expect(routes.product('focus-cap')).toBe('/producto/focus-cap/');
  });

  it('keeps the combos page at the combos segment', () => {
    expect(COMBOS_SEGMENT).toBe('combos');
    expect(routes.combos()).toBe(routes.category(COMBOS_SEGMENT));
  });

  it.each([
    ['a slash', '../about', '..%2Fabout'],
    ['a space', 'mid night', 'mid%20night'],
    ['a question mark', 'a?b', 'a%3Fb'],
    ['a hash', 'a#b', 'a%23b'],
    ['a percent sign', '100%', '100%25'],
  ])(
    'encodes a handle with %s as one path segment',
    (_name, handle, encoded) => {
      expect(routes.category(handle)).toBe(`/tienda/${encoded}/`);
      expect(routes.product(handle)).toBe(`/producto/${encoded}/`);
    },
  );

  it('lists the handles that would take the combos address, in any case', () => {
    expect(
      comboSegmentCollisions(['proteinas', 'combos', 'Combos', 'COMBOS']),
    ).toEqual(['combos', 'Combos', 'COMBOS']);
  });

  it.each([['combo'], ['combos-2'], ['mis-combos'], ['combosx'], ['']])(
    'does not flag the handle %j',
    (handle) => {
      expect(comboSegmentCollisions([handle])).toEqual([]);
    },
  );

  it('finds nothing in a list without the combos handle', () => {
    expect(comboSegmentCollisions(['proteinas', 'gomitas'])).toEqual([]);
  });
});
