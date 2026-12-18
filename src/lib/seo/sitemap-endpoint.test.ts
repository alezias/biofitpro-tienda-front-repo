import type { APIContext } from 'astro';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../pages/sitemap.xml';

const { listCollections, listProducts } = vi.hoisted(() => ({
  listCollections: vi.fn(),
  listProducts: vi.fn(),
}));
vi.mock('../commerce', () => ({ commerce: { listCollections, listProducts } }));

/** The route context with only the site address, which is all the endpoint reads. */
function contextFor(site: URL | undefined): APIContext {
  return { site } as unknown as APIContext;
}

beforeEach(() => {
  listCollections.mockReset();
  listProducts.mockReset();
});

describe('sitemap.xml endpoint', () => {
  it('answers 200 with XML that lists each page of the catalog once, from the site address', async () => {
    listCollections.mockResolvedValue([{ handle: 'fibras' }]);
    listProducts.mockResolvedValue([
      { handle: 'fibra-6-en-1' },
      { handle: 'biotina' },
    ]);
    const res = await GET(contextFor(new URL('https://tienda.example')));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe(
      'application/xml; charset=utf-8',
    );
    expect(await res.text()).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://tienda.example/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/combos/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/fibras/</loc></url>',
        '  <url><loc>https://tienda.example/producto/fibra-6-en-1/</loc></url>',
        '  <url><loc>https://tienda.example/producto/biotina/</loc></url>',
        '  <url><loc>https://tienda.example/nosotros/</loc></url>',
        '  <url><loc>https://tienda.example/contacto/</loc></url>',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });

  it('lists the fixed pages alone when the catalog is empty', async () => {
    listCollections.mockResolvedValue([]);
    listProducts.mockResolvedValue([]);
    const res = await GET(contextFor(new URL('https://tienda.example')));
    expect(await res.text()).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://tienda.example/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/combos/</loc></url>',
        '  <url><loc>https://tienda.example/nosotros/</loc></url>',
        '  <url><loc>https://tienda.example/contacto/</loc></url>',
        '</urlset>',
        '',
      ].join('\n'),
    );
    expect(listCollections).toHaveBeenCalledTimes(1);
    expect(listProducts).toHaveBeenCalledTimes(1);
  });

  it('throws the site address message before reading the catalog when the site address is unset', async () => {
    await expect(GET(contextFor(undefined))).rejects.toThrow(
      new Error('The sitemap needs the site address: set SITE_URL.'),
    );
    expect(listCollections).not.toHaveBeenCalled();
    expect(listProducts).not.toHaveBeenCalled();
  });

  it('fails instead of writing a partial sitemap when the catalog cannot be read', async () => {
    listCollections.mockResolvedValue([{ handle: 'fibras' }]);
    listProducts.mockRejectedValue(new Error('Catalog unavailable'));
    await expect(
      GET(contextFor(new URL('https://tienda.example'))),
    ).rejects.toThrow(new Error('Catalog unavailable'));
  });
});
