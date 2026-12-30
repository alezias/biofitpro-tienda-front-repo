import { describe, expect, it } from 'vitest';
import {
  COMBOS_SEGMENT,
  CONTACT_MAP_ANCHOR,
  comboSegmentCollisions,
  currentNavHref,
  pageOfAddress,
  routes,
  SEARCH_PARAM,
  withFinalSlash,
} from './routes';

const NAV_HREFS = [
  routes.home(),
  routes.shop(),
  routes.combos(),
  routes.about(),
  routes.contact(),
];

describe('withFinalSlash', () => {
  it.each([
    ['/contacto', '/contacto/'],
    ['/tienda/proteinas?orden=precio', '/tienda/proteinas/?orden=precio'],
    ['/contacto#mapa', '/contacto/#mapa'],
    ['/buscar?q=proteina', '/buscar/?q=proteina'],
    ['/contacto/', '/contacto/'],
    ['/contacto/#mapa', '/contacto/#mapa'],
    ['/', '/'],
    ['/#preguntas', '/#preguntas'],
    ['/search-index.json', '/search-index.json'],
    ['/cart-prices.json?v=2', '/cart-prices.json?v=2'],
    ['https://example.com/contacto', 'https://example.com/contacto'],
    ['//example.com/contacto', '//example.com/contacto'],
  ])('draws %s as %s', (href, drawn) => {
    expect(withFinalSlash(href)).toBe(drawn);
  });
});

describe('pageOfAddress', () => {
  it.each([
    ['/contacto#mapa', '/contacto/'],
    ['/tienda/proteinas?orden=precio', '/tienda/proteinas/'],
    ['/tienda/proteinas/', '/tienda/proteinas/'],
    ['/search-index.json', '/search-index.json'],
  ])('names the page of %s as %s', (href, page) => {
    expect(pageOfAddress(href)).toBe(page);
  });
});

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

  it('keeps the longer of two covering links, whichever is listed first', () => {
    expect(
      currentNavHref('/tienda/combos/', [routes.combos(), routes.shop()]),
    ).toBe('/tienda/combos/');
    expect(
      currentNavHref('/tienda/combos/', [routes.shop(), routes.combos()]),
    ).toBe('/tienda/combos/');
  });

  it('keeps the first of two equally long links that both cover the page', () => {
    // Same length, both cover: "/product" is the start of "/producto/", which the shop section covers.
    expect(currentNavHref('/producto/x/', ['/tienda/', '/product'])).toBe(
      '/tienda/',
    );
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

  it('names the variant of a product address, encoded, and leaves out an empty one', () => {
    expect(routes.product('whey', 'bfp-1-ore')).toBe(
      '/producto/whey/?sabor=bfp-1-ore',
    );
    expect(routes.product('whey', 'gid://v/1&x=2')).toBe(
      '/producto/whey/?sabor=gid%3A%2F%2Fv%2F1%26x%3D2',
    );
    expect(routes.product('whey', '')).toBe('/producto/whey/');
  });

  it('builds the address of the search index file, with no trailing slash', () => {
    expect(routes.searchIndex()).toBe('/search-index.json');
    expect(routes.cartPrices()).toBe('/cart-prices.json');
  });

  it('builds the search page address, with the search text in the q parameter when there is one', () => {
    expect(SEARCH_PARAM).toBe('q');
    expect(routes.search()).toBe('/buscar/');
    expect(routes.search('')).toBe('/buscar/');
    expect(routes.search('whey')).toBe('/buscar/?q=whey');
    expect(routes.search(' ')).toBe('/buscar/?q=%20');
  });

  it.each([
    ['a space', 'whey gold', 'whey%20gold'],
    ['an accent', 'proteína', 'prote%C3%ADna'],
    ['an ampersand and an equals sign', 'a&b=c', 'a%26b%3Dc'],
    ['a hash', 'a#b', 'a%23b'],
    ['a question mark', 'a?b', 'a%3Fb'],
    ['a slash', '../x', '..%2Fx'],
    ['a percent sign', '100%', '100%25'],
    ['markup', '<b>', '%3Cb%3E'],
  ])('encodes a search text with %s as one value', (_name, query, encoded) => {
    expect(routes.search(query)).toBe(`/buscar/?q=${encoded}`);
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
