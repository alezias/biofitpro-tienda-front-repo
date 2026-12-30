import type { APIContext } from 'astro';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../pages/sitemap.xml';
import { menuTooLongError } from '../site/menu-width';

const { listCollections, listProducts } = vi.hoisted(() => ({
  listCollections: vi.fn(),
  listProducts: vi.fn(),
}));
vi.mock('../commerce', () => ({ commerce: { listCollections, listProducts } }));

const { getSettings, getPage } = vi.hoisted(() => ({
  getSettings: vi.fn(),
  getPage: vi.fn(),
}));
vi.mock('../settings', () => ({ getSettings }));
vi.mock('../pages', () => ({ getPage }));

const { listInfoPages } = vi.hoisted(() => ({ listInfoPages: vi.fn() }));
vi.mock('../info', () => ({ listInfoPages }));

/** The route context with only the site address, which is all the endpoint reads. */
function contextFor(site: URL | undefined): APIContext {
  return { site } as unknown as APIContext;
}

/** The menu and the help column the test store has: their addresses are the pages the sitemap lists. */
const TEST_SETTINGS = {
  header: {
    kind: 'header',
    nav: [
      { label: 'Inicio', href: '/' },
      { label: 'Tienda', href: '/tienda/' },
      { label: 'Contacto', href: '/contacto/' },
    ],
  },
  footer: {
    kind: 'footer',
    help: [{ label: 'Preguntas frecuentes', href: '/#preguntas' }],
  },
};

afterEach(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  listCollections.mockReset();
  listProducts.mockReset();
  getSettings.mockReset();
  getSettings.mockImplementation(async (kind: string) =>
    kind === 'header' ? TEST_SETTINGS.header : TEST_SETTINGS.footer,
  );
  getPage.mockReset();
  getPage.mockResolvedValue({ sections: [] });
  listInfoPages.mockReset();
  listInfoPages.mockResolvedValue([]);
});

describe('sitemap.xml endpoint', () => {
  it('answers 200 with XML that lists each page of the catalog once, from the site address', async () => {
    listCollections.mockResolvedValue([{ handle: 'fibras' }]);
    listProducts.mockResolvedValue([
      { handle: 'fibra-6-en-1', isCombo: true, collectionHandles: ['fibras'] },
      { handle: 'biotina', collectionHandles: ['fibras'] },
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

  it('leaves a hidden category and one with no product on sale out of the sitemap, and accepts a menu link to the latter', async () => {
    listCollections.mockResolvedValue([
      { handle: 'fibras', title: 'Fibras' },
      { handle: 'oculta', title: 'Oculta', draft: true },
      { handle: 'vacia', title: 'Vacía' },
    ]);
    listProducts.mockResolvedValue([
      { handle: 'biotina', collectionHandles: ['fibras', 'oculta'] },
    ]);
    getSettings.mockImplementation(async (kind: string) =>
      kind === 'header'
        ? {
            ...TEST_SETTINGS.header,
            nav: [{ label: 'Vacía', href: '/tienda/vacia/' }],
          }
        : TEST_SETTINGS.footer,
    );
    const res = await GET(contextFor(new URL('https://tienda.example')));
    expect(await res.text()).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://tienda.example/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/</loc></url>',
        '  <url><loc>https://tienda.example/tienda/fibras/</loc></url>',
        '  <url><loc>https://tienda.example/producto/biotina/</loc></url>',
        '  <url><loc>https://tienda.example/nosotros/</loc></url>',
        '  <url><loc>https://tienda.example/contacto/</loc></url>',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });

  it('stops the build, naming the hidden category in both languages, when a menu link goes to it', async () => {
    listCollections.mockResolvedValue([
      { handle: 'oculta', title: 'Creatinas', draft: true },
    ]);
    listProducts.mockResolvedValue([]);
    getSettings.mockImplementation(async (kind: string) =>
      kind === 'header'
        ? {
            ...TEST_SETTINGS.header,
            nav: [{ label: 'Ver creatinas', href: '/tienda/oculta/' }],
          }
        : TEST_SETTINGS.footer,
    );
    await expect(
      GET(contextFor(new URL('https://tienda.example'))),
    ).rejects.toThrow(
      [
        'El enlace "Ver creatinas" (menú principal, ajustes del encabezado) lleva a la categoría oculta "Creatinas". Muéstrala o cambia el enlace.',
        'The link "Ver creatinas" (main menu, header settings) goes to the hidden category "Creatinas". Show it or change the link.',
      ].join('\n'),
    );
  });

  describe('the information pages', () => {
    const shown = {
      id: 'envios',
      title: 'Envíos y *entregas*',
      draft: false,
      html: '',
    };
    const hidden = {
      id: 'cambios',
      title: 'Cambios y *devoluciones*',
      draft: true,
      html: '<a href="/info/no-existe/">x</a>',
    };

    beforeEach(() => {
      listCollections.mockResolvedValue([]);
      listProducts.mockResolvedValue([
        { handle: 'omega-6', title: 'Omega 6', draft: true },
      ]);
    });

    it('lists a shown page, accepts a link to it, and neither lists a hidden one nor reads its text', async () => {
      listInfoPages.mockResolvedValue([shown, hidden]);
      getSettings.mockImplementation(async (kind: string) =>
        kind === 'header'
          ? {
              ...TEST_SETTINGS.header,
              nav: [{ label: 'Envíos', href: '/info/envios/' }],
            }
          : TEST_SETTINGS.footer,
      );
      const res = await GET(contextFor(new URL('https://tienda.example')));
      const xml = await res.text();
      expect(xml).toContain(
        '<loc>https://tienda.example/info/envios/</loc></url>\n</urlset>',
      );
      expect(xml).not.toContain('/info/cambios/');
    });

    it('stops the publish for a menu link and a page copy link to a hidden page, naming it', async () => {
      listInfoPages.mockResolvedValue([hidden]);
      getSettings.mockImplementation(async (kind: string) =>
        kind === 'header'
          ? {
              ...TEST_SETTINGS.header,
              nav: [{ label: 'Cambios', href: '/info/cambios/' }],
            }
          : TEST_SETTINGS.footer,
      );
      getPage.mockImplementation(async (name: string) =>
        name === 'about'
          ? { button: { href: '/info/cambios/' } }
          : { sections: [] },
      );
      await expect(
        GET(contextFor(new URL('https://tienda.example'))),
      ).rejects.toThrow(
        new Error(
          [
            'El enlace "Cambios" (menú principal, ajustes del encabezado) lleva a la página de información oculta "Cambios y devoluciones". Muéstrala o cambia el enlace.',
            'The link "Cambios" (main menu, header settings) goes to the hidden information page "Cambios y devoluciones". Show it or change the link.',
            'pages/about: el enlace /info/cambios/ lleva a la página de información oculta "Cambios y devoluciones". Muéstrala o cambia el enlace.',
            'pages/about: the link /info/cambios/ goes to the hidden information page "Cambios y devoluciones". Show it or change the link.',
          ].join('\n'),
        ),
      );
    });

    it('stops the publish for the links inside the text of a shown page', async () => {
      listInfoPages.mockResolvedValue([
        {
          ...shown,
          html: '<p><a href="/producto/omega-6/">a</a> <a href="/info/otra/">b</a> <a href="/nosotros/">c</a> <a href="https://example.com/x">d</a></p>',
        },
      ]);
      await expect(
        GET(contextFor(new URL('https://tienda.example'))),
      ).rejects.toThrow(
        new Error(
          [
            'info/envios: el enlace /producto/omega-6/ lleva al producto oculto "Omega 6". Muéstralo o cambia el enlace.',
            'info/envios: el enlace /info/otra/ no lleva a ninguna página del sitio. Corrige la dirección o quita el enlace.',
            'info/envios: the link /producto/omega-6/ goes to the hidden product "Omega 6". Show it or change the link.',
            'info/envios: the link /info/otra/ goes to no page of the site. Fix the address or remove the link.',
          ].join('\n'),
        ),
      );
    });
  });

  describe('an address with or without its final slash', () => {
    beforeEach(() => {
      listCollections.mockResolvedValue([{ handle: 'proteinas' }]);
      listProducts.mockResolvedValue([
        { handle: 'whey', collectionHandles: ['proteinas'] },
      ]);
      listInfoPages.mockResolvedValue([
        {
          id: 'envios',
          title: 'Envíos',
          draft: false,
          html: '<p><a href="/contacto">a</a> <a href="/tienda/proteinas#top">b</a></p>',
        },
      ]);
    });

    it('is accepted in the menu, the help list, the page copy and the text of an information page', async () => {
      getSettings.mockImplementation(async (kind: string) =>
        kind === 'header'
          ? {
              ...TEST_SETTINGS.header,
              nav: [
                { label: 'Contacto', href: '/contacto' },
                { label: 'Proteínas', href: '/tienda/proteinas' },
              ],
            }
          : {
              ...TEST_SETTINGS.footer,
              help: [
                { label: 'Proteínas', href: '/tienda/proteinas?orden=precio' },
              ],
            },
      );
      getPage.mockImplementation(async (name: string) =>
        name === 'about'
          ? {
              sections: [
                {
                  type: 'categories',
                  link: { label: 'Ver', href: '/contacto' },
                },
                {
                  type: 'categories',
                  link: { label: 'Ver', href: '/tienda/proteinas' },
                },
              ],
            }
          : { sections: [] },
      );
      const res = await GET(contextFor(new URL('https://tienda.example')));
      expect(res.status).toBe(200);
    });

    it('stops the publish for an address that is no page, with or without its final slash, in each place', async () => {
      getSettings.mockImplementation(async (kind: string) =>
        kind === 'header'
          ? {
              ...TEST_SETTINGS.header,
              nav: [{ label: 'Nada', href: '/no-existe' }],
            }
          : {
              ...TEST_SETTINGS.footer,
              help: [{ label: 'Nada', href: '/no-existe/' }],
            },
      );
      getPage.mockImplementation(async (name: string) =>
        name === 'about'
          ? {
              sections: [
                {
                  type: 'categories',
                  link: { label: 'Ver', href: '/no-existe' },
                },
              ],
            }
          : { sections: [] },
      );
      listInfoPages.mockResolvedValue([
        {
          id: 'envios',
          title: 'Envíos',
          draft: false,
          html: '<p><a href="/no-existe">a</a></p>',
        },
      ]);
      await expect(
        GET(contextFor(new URL('https://tienda.example'))),
      ).rejects.toThrow(
        new Error(
          [
            'El enlace "Nada" (menú principal, ajustes del encabezado) lleva a "/no-existe/", que no es una página del sitio. Corrige la dirección o quita el enlace.',
            'El enlace "Nada" (columna de ayuda, ajustes del pie de página) lleva a "/no-existe/", que no es una página del sitio. Corrige la dirección o quita el enlace.',
            'The link "Nada" (main menu, header settings) goes to "/no-existe/", which is not a page of the site. Fix the address or remove the link.',
            'The link "Nada" (help column, footer settings) goes to "/no-existe/", which is not a page of the site. Fix the address or remove the link.',
            'pages/about: el enlace /no-existe no lleva a ninguna página del sitio. Corrige la dirección o quita el enlace.',
            'info/envios: el enlace /no-existe no lleva a ninguna página del sitio. Corrige la dirección o quita el enlace.',
            'pages/about: the link /no-existe goes to no page of the site. Fix the address or remove the link.',
            'info/envios: the link /no-existe goes to no page of the site. Fix the address or remove the link.',
          ].join('\n'),
        ),
      );
    });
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

  it('stops the build, naming the item and its address, when a menu link names no page', async () => {
    listCollections.mockResolvedValue([{ handle: 'fibras' }]);
    listProducts.mockResolvedValue([]);
    getSettings.mockImplementation(async (kind: string) =>
      kind === 'header'
        ? {
            ...TEST_SETTINGS.header,
            nav: [{ label: 'Proteínas', href: '/no-existe/' }],
          }
        : TEST_SETTINGS.footer,
    );
    await expect(
      GET(contextFor(new URL('https://tienda.example'))),
    ).rejects.toThrow(
      [
        'El enlace "Proteínas" (menú principal, ajustes del encabezado) lleva a "/no-existe/", que no es una página del sitio. Corrige la dirección o quita el enlace.',
        'The link "Proteínas" (main menu, header settings) goes to "/no-existe/", which is not a page of the site. Fix the address or remove the link.',
      ].join('\n'),
    );
  });

  describe('the links of the page copy', () => {
    /** The About page holds one button per address in a borrowed section; the other pages hold no link. */
    const aboutCopyLinks = (...hrefs: string[]) =>
      getPage.mockImplementation(async (name: string) =>
        name === 'about'
          ? {
              sections: hrefs.map((href) => ({
                type: 'categories',
                link: { label: 'Ver', href },
              })),
            }
          : { sections: [] },
      );

    it('stops the publish, naming the document, the address and the hidden product in both languages', async () => {
      listCollections.mockResolvedValue([]);
      listProducts.mockResolvedValue([
        { handle: 'omega-6', title: 'Omega 6', draft: true },
      ]);
      aboutCopyLinks('/producto/omega-6/');
      await expect(
        GET(contextFor(new URL('https://tienda.example'))),
      ).rejects.toThrow(
        new Error(
          [
            'pages/about: el enlace /producto/omega-6/ lleva al producto oculto "Omega 6". Muéstralo o cambia el enlace.',
            'pages/about: the link /producto/omega-6/ goes to the hidden product "Omega 6". Show it or change the link.',
          ].join('\n'),
        ),
      );
    });

    it('stops the publish for an address that names no page, and for the combos page with no combo', async () => {
      listCollections.mockResolvedValue([{ handle: 'fibras' }]);
      listProducts.mockResolvedValue([
        { handle: 'biotina', isCombo: false, collectionHandles: ['fibras'] },
      ]);
      aboutCopyLinks('/tienda/geles/', '/tienda/combos/');
      await expect(
        GET(contextFor(new URL('https://tienda.example'))),
      ).rejects.toThrow(
        new Error(
          [
            'pages/about: el enlace /tienda/geles/ no lleva a ninguna página del sitio: no hay categoría ni producto con esa dirección. Corrige la dirección o quita el enlace.',
            'pages/about: el enlace /tienda/combos/ lleva a los combos, y el catálogo no tiene ninguno. Agrega un combo o quita el enlace.',
            'pages/about: the link /tienda/geles/ goes to no page of the site: there is no category or product at that address. Fix the address or remove the link.',
            'pages/about: the link /tienda/combos/ goes to the combos, and the catalog has none. Add a combo or remove the link.',
          ].join('\n'),
        ),
      );
    });

    it('accepts a link to a category with no product on sale, which keeps its page', async () => {
      listCollections.mockResolvedValue([{ handle: 'vacia', title: 'Vacía' }]);
      listProducts.mockResolvedValue([]);
      aboutCopyLinks('/tienda/vacia/');
      const res = await GET(contextFor(new URL('https://tienda.example')));
      expect(res.status).toBe(200);
    });

    it('stops a CMS preview build too, since the CMS checks a publish with one', async () => {
      vi.stubEnv('CMS_PREVIEW', 'true');
      listCollections.mockResolvedValue([]);
      listProducts.mockResolvedValue([
        { handle: 'omega-6', title: 'Omega 6', draft: true },
      ]);
      aboutCopyLinks('/producto/omega-6/');
      await expect(
        GET(contextFor(new URL('https://tienda.example'))),
      ).rejects.toThrow('/producto/omega-6/');
    });
  });

  it.each([
    ['eight names of sixty-one letters', [8, 8, 8, 8, 8, 8, 8, 5], 200],
    ['eight names of sixty-two letters', [8, 8, 8, 8, 8, 8, 7, 7], 'stop'],
  ])(
    'publishes a menu of %s with the links it has, and stops it when the names are too long',
    async (_, counts, outcome) => {
      getSettings.mockImplementation(async (kind: string) =>
        kind === 'header'
          ? {
              ...TEST_SETTINGS.header,
              nav: counts.map((n) => ({
                label: 'o'.repeat(n),
                href: '/nosotros/',
              })),
            }
          : TEST_SETTINGS.footer,
      );
      listCollections.mockResolvedValue([]);
      listProducts.mockResolvedValue([]);
      const attempt = GET(contextFor(new URL('https://tienda.example')));
      if (outcome === 200) {
        expect((await attempt).status).toBe(200);
      } else {
        await expect(attempt).rejects.toThrow(menuTooLongError());
      }
    },
  );

  it('accepts a menu link to the combos page when the catalog has a combo, and drops it when it has none', async () => {
    getSettings.mockImplementation(async (kind: string) =>
      kind === 'header'
        ? {
            ...TEST_SETTINGS.header,
            nav: [{ label: 'Combos', href: '/tienda/combos/' }],
          }
        : TEST_SETTINGS.footer,
    );
    listCollections.mockResolvedValue([]);
    listProducts.mockResolvedValue([{ handle: 'fibra', isCombo: true }]);
    const withCombo = await GET(contextFor(new URL('https://tienda.example')));
    expect(withCombo.status).toBe(200);
    listProducts.mockResolvedValue([{ handle: 'biotina', isCombo: false }]);
    const withoutCombo = await GET(
      contextFor(new URL('https://tienda.example')),
    );
    expect(withoutCombo.status).toBe(200);
  });

  it('fails instead of writing a partial sitemap when the catalog cannot be read', async () => {
    listCollections.mockResolvedValue([{ handle: 'fibras' }]);
    listProducts.mockRejectedValue(new Error('Catalog unavailable'));
    await expect(
      GET(contextFor(new URL('https://tienda.example'))),
    ).rejects.toThrow(new Error('Catalog unavailable'));
  });
});
