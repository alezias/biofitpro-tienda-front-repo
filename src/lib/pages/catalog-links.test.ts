import { describe, expect, it } from 'vitest';
import {
  assertCatalogLinks,
  type CatalogHandles,
  missingCatalogLinks,
} from './catalog-links';

const makeCatalog = (): CatalogHandles => ({
  categories: [
    { handle: 'proteinas', title: 'Proteínas' },
    { handle: 'creatinas', title: 'Creatinas' },
    { handle: 'niños', title: 'Niños' },
    { handle: 'omega', title: 'Omega', draft: true },
  ],
  products: [
    { handle: 'whey-protein', title: 'Whey' },
    { handle: 'omega-6', title: 'Omega 6', draft: true },
  ],
});

describe('missingCatalogLinks', () => {
  it('finds the addresses of missing categories and products, at any depth, in order', () => {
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
    expect(missingCatalogLinks(copy, makeCatalog())).toEqual([
      '/tienda/geles/',
      '/producto/omega-3/',
    ]);
  });

  it.each([
    '/tienda/proteinas/',
    '/tienda/proteinas',
    '/tienda/proteinas/?orden=precio',
    '/tienda/creatinas/#lista',
    '/tienda/combos/',
    '/tienda/ni%C3%B1os/',
    '/producto/whey-protein/',
    '/tienda/',
    '/',
    '/nosotros/',
    'https://example.com/tienda/geles/',
    'Ver /tienda/geles/ en la tienda',
    '/tienda/geles/extra/',
  ])('accepts %s', (href) => {
    expect(missingCatalogLinks({ href }, makeCatalog())).toEqual([]);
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
    expect(missingCatalogLinks({ href }, makeCatalog())).toEqual([href]);
  });

  it('reports an address once, however often it appears', () => {
    const copy = ['/tienda/geles/', { a: '/tienda/geles/' }];
    expect(missingCatalogLinks(copy, makeCatalog())).toEqual([
      '/tienda/geles/',
    ]);
  });

  it('skips values that are not text', () => {
    const copy = { n: 3, flag: true, none: null, nothing: undefined };
    expect(missingCatalogLinks(copy, makeCatalog())).toEqual([]);
  });
});

describe('assertCatalogLinks', () => {
  it('names the file and every missing address', () => {
    expect(() =>
      assertCatalogLinks(
        ['/tienda/geles/', '/producto/omega-3/'],
        makeCatalog(),
        'home.yaml',
      ),
    ).toThrow(
      'home.yaml: no category or product for /tienda/geles/, /producto/omega-3/. Check the address or add the file under src/content/categories/ or src/content/products/.',
    );
  });

  it('returns quietly when every catalog link exists', () => {
    expect(
      assertCatalogLinks(['/tienda/proteinas/'], makeCatalog(), 'home.yaml'),
    ).toBeUndefined();
  });
});

describe('a link to a hidden product', () => {
  it('stops the build and names the product in both languages', () => {
    expect(() =>
      assertCatalogLinks(
        ['/producto/omega-6/'],
        makeCatalog(),
        'src/content/pages/home.yaml',
      ),
    ).toThrow(
      new Error(
        'pages/home: el enlace /producto/omega-6/ lleva al producto oculto "Omega 6". Muéstralo o cambia el enlace. / pages/home: the link /producto/omega-6/ goes to the hidden product "Omega 6". Show it or change the link.',
      ),
    );
  });

  it('is not told as hidden when the address is a category that names none', () => {
    expect(() =>
      assertCatalogLinks(['/tienda/omega-6/'], makeCatalog(), 'home.yaml'),
    ).toThrow('home.yaml: no category or product for /tienda/omega-6/.');
  });
});

describe('a link to a hidden category', () => {
  it('stops the build and names the category in both languages', () => {
    expect(() =>
      assertCatalogLinks(
        ['/tienda/omega/'],
        makeCatalog(),
        'src/content/pages/home.yaml',
      ),
    ).toThrow(
      new Error(
        'pages/home: el enlace /tienda/omega/ lleva a la categoría oculta "Omega". Muéstrala o cambia el enlace. / pages/home: the link /tienda/omega/ goes to the hidden category "Omega". Show it or change the link.',
      ),
    );
  });
});
