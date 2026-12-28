import { describe, expect, it } from 'vitest';
import { routes } from '../routes';
import { sitemapPaths, sitemapXml } from './sitemap';

const SITE = new URL('https://tienda.example');

describe('sitemapPaths', () => {
  it('lists the fixed pages, then each category and product, then about and contact', () => {
    expect(
      sitemapPaths(
        [{ handle: 'fibras' }],
        [{ handle: 'fibra-6-en-1', isCombo: true }, { handle: 'biotina' }],
      ),
    ).toStrictEqual([
      '/',
      '/tienda/',
      '/tienda/combos/',
      '/tienda/fibras/',
      '/producto/fibra-6-en-1/',
      '/producto/biotina/',
      '/nosotros/',
      '/contacto/',
    ]);
  });

  it('leaves the combos page out when the catalog has no combo', () => {
    expect(
      sitemapPaths(
        [{ handle: 'fibras' }],
        [{ handle: 'biotina', isCombo: false }],
      ),
    ).toStrictEqual([
      '/',
      '/tienda/',
      '/tienda/fibras/',
      '/producto/biotina/',
      '/nosotros/',
      '/contacto/',
    ]);
  });

  it('leaves the search page out, with or without a text', () => {
    const paths = sitemapPaths([{ handle: 'fibras' }], [{ handle: 'biotina' }]);
    expect(paths).not.toContain(routes.search());
    expect(paths.some((path) => path.startsWith(routes.search()))).toBe(false);
    expect(paths.some((path) => path.includes('buscar'))).toBe(false);
  });

  it('encodes each handle as one path segment', () => {
    expect(
      sitemapPaths([{ handle: 'a b' }], [{ handle: 'x/y', isCombo: true }]),
    ).toStrictEqual([
      '/',
      '/tienda/',
      '/tienda/combos/',
      '/tienda/a%20b/',
      '/producto/x%2Fy/',
      '/nosotros/',
      '/contacto/',
    ]);
  });

  it('lists the fixed pages alone when the catalog is empty', () => {
    expect(sitemapPaths([], [])).toStrictEqual([
      '/',
      '/tienda/',
      '/nosotros/',
      '/contacto/',
    ]);
  });
});

describe('sitemapXml', () => {
  it('writes one url entry per path, resolved against the site address', () => {
    expect(sitemapXml(SITE, ['/', '/tienda/fibras/'])).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://tienda.example/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/fibras/</loc></url>',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });

  it('writes an empty urlset when there are no paths', () => {
    expect(sitemapXml(SITE, [])).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });
});
