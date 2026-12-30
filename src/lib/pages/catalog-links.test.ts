import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { routes } from '../routes';
import {
  catalogPageOf,
  copyLinkProblems,
  copyLinksError,
  missingPageLinks,
} from './catalog-links';
import { contactsSchema } from './schemas/contacts';

/** The pages the build writes for a catalog of two categories and two products, with or without combos. */
const makePages = (withCombos: boolean): Set<string> =>
  new Set([
    routes.home(),
    routes.shop(),
    ...(withCombos ? [routes.combos()] : []),
    routes.category('proteinas'),
    routes.category('creatinas'),
    routes.category('niños'),
    routes.category('vacia'),
    routes.product('whey-protein'),
    routes.product('biotina'),
    routes.about(),
    routes.contact(),
    routes.search(),
  ]);

const NO_HIDDEN = { categories: [], products: [] };

describe('catalogPageOf', () => {
  it.each([
    ['/tienda/proteinas', '/tienda/proteinas/'],
    ['/tienda/proteinas/?orden=precio', '/tienda/proteinas/'],
    ['/tienda/creatinas/#lista', '/tienda/creatinas/'],
    ['/tienda/ni%C3%B1os/', '/tienda/ni%C3%B1os/'],
    ['/tienda/combos/', '/tienda/combos/'],
    ['/producto/whey-protein/', '/producto/whey-protein/'],
  ])('names the page of %s', (href, page) => {
    expect(catalogPageOf(href)).toBe(page);
  });

  it.each([
    '/tienda/',
    '/',
    '/nosotros/',
    'https://example.com/tienda/geles/',
    'Ver /tienda/geles/ en la tienda',
    '/tienda/geles/extra/',
  ])('names no page for %s', (href) => {
    expect(catalogPageOf(href)).toBeUndefined();
  });
});

describe('missingPageLinks', () => {
  it('finds the addresses that name no page, at any depth, in order', () => {
    const copy = {
      meta: {},
      sections: [
        { link: { label: 'Ver', href: '/tienda/geles/' } },
        {
          items: [
            { link: { href: '/tienda/proteinas/' } },
            { link: { href: '/producto/omega-3/' } },
          ],
        },
      ],
    };
    expect(missingPageLinks(copy, makePages(true))).toEqual([
      { href: '/tienda/geles/', page: '/tienda/geles/' },
      { href: '/producto/omega-3/', page: '/producto/omega-3/' },
    ]);
  });

  it.each([
    '/tienda/proteinas/',
    '/tienda/proteinas',
    '/tienda/proteinas/?orden=precio',
    '/tienda/creatinas/#lista',
    '/tienda/ni%C3%B1os/',
    '/tienda/vacia/',
    '/producto/whey-protein/',
    '/tienda/',
    '/',
    '/nosotros/',
    '/nosotros',
    '/contacto',
    '/tienda',
    '/buscar',
    '/_astro/hero-lifestyle.BGmZr6FZ.jpg',
    'https://example.com/tienda/geles/',
    'Ver /tienda/geles/ en la tienda',
  ])('accepts %s', (href) => {
    expect(missingPageLinks({ href }, makePages(true))).toEqual([]);
  });

  it.each([
    ['/no-existe', '/no-existe/'],
    ['/no-existe/?x=1#y', '/no-existe/'],
    ['/tienda/geles/extra', '/tienda/geles/extra/'],
    ['/contacto/extra/', '/contacto/extra/'],
  ])('reports %s, which names the page %s', (href, page) => {
    expect(missingPageLinks({ href }, makePages(true))).toEqual([
      { href, page },
    ]);
  });

  it.each([
    '/tienda/geles/',
    '/tienda/geles',
    '/tienda/geles/?x=1',
    '/tienda/Proteinas/',
    '/producto/whey/',
    '/producto/whey-protein-2/#info',
    '/tienda/%E0%A4%A/',
    '/tienda/__proto__/',
    '/producto/constructor/',
  ])('reports %s', (href) => {
    expect(missingPageLinks({ href }, makePages(true))).toEqual([
      { href, page: catalogPageOf(href) },
    ]);
  });

  it('reports the combos address when the catalog has no combo, and accepts it when it has one', () => {
    const copy = { href: '/tienda/combos/' };
    expect(missingPageLinks(copy, makePages(false))).toEqual([
      { href: '/tienda/combos/', page: '/tienda/combos/' },
    ]);
    expect(missingPageLinks(copy, makePages(true))).toEqual([]);
  });

  it('reports an address once, however often it appears', () => {
    const copy = ['/tienda/geles/', { a: '/tienda/geles/' }];
    expect(missingPageLinks(copy, makePages(true))).toEqual([
      { href: '/tienda/geles/', page: '/tienda/geles/' },
    ]);
  });

  it('does not read a path in a text field as a link, so "/mes" passes', () => {
    const copy = {
      unit: '/mes',
      sections: [{ price: '/kg', note: '/no-existe' }],
    };
    expect(missingPageLinks(copy, makePages(true))).toEqual([]);
  });

  it('checks a value of an href field as a link, and a catalog address in any other text', () => {
    const copy = {
      link: { label: 'Ver', href: '/mes' },
      note: '/tienda/geles/',
    };
    expect(missingPageLinks(copy, makePages(true))).toEqual([
      { href: '/mes', page: '/mes/' },
      { href: '/tienda/geles/', page: '/tienda/geles/' },
    ]);
  });

  it('skips values that are not text', () => {
    const copy = { n: 3, flag: true, none: null, nothing: undefined };
    expect(missingPageLinks(copy, makePages(true))).toEqual([]);
  });
});

describe('copyLinkProblems', () => {
  it('names the document, the address and the hidden product', () => {
    expect(
      copyLinkProblems(
        [{ file: 'pages/home', copy: { href: '/producto/omega-6/' } }],
        makePages(true),
        {
          categories: [],
          products: [{ handle: 'omega-6', title: 'Omega 6' }],
        },
      ),
    ).toEqual([
      {
        file: 'pages/home',
        href: '/producto/omega-6/',
        reason: 'hiddenProduct',
        title: 'Omega 6',
      },
    ]);
  });

  it('names the hidden category', () => {
    expect(
      copyLinkProblems(
        [{ file: 'pages/about', copy: { href: '/tienda/omega/' } }],
        makePages(true),
        {
          categories: [{ handle: 'omega', title: 'Omega' }],
          products: [],
        },
      ),
    ).toEqual([
      {
        file: 'pages/about',
        href: '/tienda/omega/',
        reason: 'hiddenCategory',
        title: 'Omega',
      },
    ]);
  });

  it('gives the reason of a combos link when the catalog has no combo', () => {
    expect(
      copyLinkProblems(
        [{ file: 'pages/home', copy: { href: '/tienda/combos/' } }],
        makePages(false),
        NO_HIDDEN,
      ),
    ).toEqual([
      {
        file: 'pages/home',
        href: '/tienda/combos/',
        reason: 'noCombos',
      },
    ]);
  });

  it('gives no problem for a category with no product on sale, which keeps its page', () => {
    expect(
      copyLinkProblems(
        [{ file: 'pages/home', copy: { href: '/tienda/vacia/' } }],
        makePages(true),
        NO_HIDDEN,
      ),
    ).toEqual([]);
  });

  it('gives a plain problem for an address that names no page', () => {
    expect(
      copyLinkProblems(
        [{ file: 'pages/not-found', copy: { href: '/tienda/geles/' } }],
        makePages(true),
        NO_HIDDEN,
      ),
    ).toEqual([
      {
        file: 'pages/not-found',
        href: '/tienda/geles/',
        reason: 'notPage',
      },
    ]);
  });

  it('accepts a page address with no final slash, and refuses one that is no page', () => {
    expect(
      copyLinkProblems(
        [
          { file: 'pages/about', copy: { href: '/contacto' } },
          { file: 'pages/not-found', copy: { href: '/no-existe' } },
        ],
        makePages(true),
        NO_HIDDEN,
      ),
    ).toEqual([
      { file: 'pages/not-found', href: '/no-existe', reason: 'notPage' },
    ]);
  });
});

describe('copyLinksError', () => {
  it('says a hidden product in Spanish and then in English, with its document and address', () => {
    expect(
      copyLinksError([
        {
          file: 'pages/home',
          href: '/producto/omega-6/',
          reason: 'hiddenProduct',
          title: 'Omega 6',
        },
      ]),
    ).toBe(
      [
        'pages/home: el enlace /producto/omega-6/ lleva al producto oculto "Omega 6". Muéstralo o cambia el enlace.',
        'pages/home: the link /producto/omega-6/ goes to the hidden product "Omega 6". Show it or change the link.',
      ].join('\n'),
    );
  });

  it('says a hidden category in both languages', () => {
    expect(
      copyLinksError([
        {
          file: 'pages/about',
          href: '/tienda/omega/',
          reason: 'hiddenCategory',
          title: 'Omega',
        },
      ]),
    ).toBe(
      [
        'pages/about: el enlace /tienda/omega/ lleva a la categoría oculta "Omega". Muéstrala o cambia el enlace.',
        'pages/about: the link /tienda/omega/ goes to the hidden category "Omega". Show it or change the link.',
      ].join('\n'),
    );
  });

  it('says a combos link is refused when the catalog has no combo', () => {
    expect(
      copyLinksError([
        { file: 'pages/home', href: '/tienda/combos/', reason: 'noCombos' },
      ]),
    ).toBe(
      [
        'pages/home: el enlace /tienda/combos/ lleva a los combos, y el catálogo no tiene ninguno. Agrega un combo o quita el enlace.',
        'pages/home: the link /tienda/combos/ goes to the combos, and the catalog has none. Add a combo or remove the link.',
      ].join('\n'),
    );
  });

  it('says an address that names no page in both languages', () => {
    expect(
      copyLinksError([
        { file: 'pages/home', href: '/tienda/geles/', reason: 'notPage' },
      ]),
    ).toBe(
      [
        'pages/home: el enlace /tienda/geles/ no lleva a ninguna página del sitio: no hay categoría ni producto con esa dirección. Corrige la dirección o quita el enlace.',
        'pages/home: the link /tienda/geles/ goes to no page of the site: there is no category or product at that address. Fix the address or remove the link.',
      ].join('\n'),
    );
  });
});

describe('the contacts page: a link in a section borrowed from the home page', () => {
  // A categories section, borrowed from Inicio, with the link that the file gives it: the page's copy is
  // checked as a whole, so the borrowed section's link is checked like the page's own.
  const borrowedLink = (href: string) =>
    contactsSchema(() => z.string()).parse({
      meta: {},
      sections: [
        {
          type: 'heading',
          eyebrow: 'Contacto',
          headline: 'Hablemos de tu *pedido*',
          lead: 'Texto.',
        },
        {
          type: 'categories',
          eyebrow: 'Tienda',
          title: 'Categorías',
          link: { label: 'Ver todo', href },
          handles: ['proteinas', 'creatinas'],
        },
      ],
    });

  it('reports a borrowed link that names no page, in the contacts file', () => {
    const problems = copyLinkProblems(
      [{ file: 'pages/contacts', copy: borrowedLink('/tienda/geles/') }],
      makePages(true),
      NO_HIDDEN,
    );
    expect(problems).toEqual([
      { file: 'pages/contacts', href: '/tienda/geles/', reason: 'notPage' },
    ]);
    // The sitemap endpoint stops the publish with this error when there is any problem.
    expect(copyLinksError(problems)).toContain('pages/contacts');
  });

  it('gives no problem for a borrowed link to a page the build writes', () => {
    expect(
      copyLinkProblems(
        [
          {
            file: 'pages/contacts',
            copy: borrowedLink(routes.category('proteinas')),
          },
        ],
        makePages(true),
        NO_HIDDEN,
      ),
    ).toEqual([]);
  });
});
