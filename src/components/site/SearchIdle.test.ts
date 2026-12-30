import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import SearchIdle from './SearchIdle.astro';

const SEARCH = {
  kind: 'search',
  openLabel: 'Buscar productos',
  closeLabel: 'Cerrar búsqueda',
  inputLabel: 'Buscar en la tienda',
  placeholder: 'Buscar por producto',
  escHint: 'Esc',
  clearLabel: 'Borrar búsqueda',
  resultsLabel: 'Resultados de la búsqueda',
  popularLabel: 'Populares',
  categoriesLabel: 'Categorías',
  popular: ['proteína', 'creatina'],
  emptyText: 'Nada para «{q}»',
  resultCount: { one: '{n} resultado', many: '{n} resultados' },
  viewAllBaseLabel: 'Ver todos',
  viewAllLabel: 'Ver todos ({n})',
  minCharsHint: 'Escribe {min} letras',
};

const CARD = { kind: 'product-card', fromLabel: 'Desde' };

vi.mock('../../lib/settings', () => ({
  getSettings: async (kind: string) => (kind === 'search' ? SEARCH : CARD),
}));

vi.mock('../../lib/commerce', () => ({
  commerce: {
    listProducts: async () => [
      { handle: 'whey', collectionHandles: ['proteinas'] },
    ],
    listCollections: async () => [
      { handle: 'frontpage', title: 'Portada' },
      { handle: 'proteinas', title: 'Proteínas' },
    ],
  },
}));

async function render(terms: 'buttons' | 'links'): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(SearchIdle, { props: { terms } });
}

describe('SearchIdle', () => {
  it('gives the popular terms as buttons for the box to fill its field, with no link to the results', async () => {
    const html = await render('buttons');
    expect(
      [
        ...html.matchAll(/<button type="button" data-search-term="([^"]*)"/g),
      ].map((m) => m[1]),
    ).toEqual(['proteína', 'creatina']);
    expect(html).not.toContain('href="/buscar/');
  });

  it('gives the popular terms as links to the results of each term, for a page with no field to fill', async () => {
    const html = await render('links');
    expect(html).not.toContain('data-search-term');
    expect(html).not.toContain('<button');
    expect([...html.matchAll(/<a href="([^"]*)"/g)].map((m) => m[1])).toEqual([
      '/buscar/?q=prote%C3%ADna',
      '/buscar/?q=creatina',
      '/tienda/proteinas/',
    ]);
  });

  it.each(['buttons', 'links'] as const)(
    'lists the categories as links, without the front page, with %s for the terms',
    async (terms) => {
      const html = await render(terms);
      expect(html).toContain('href="/tienda/proteinas/"');
      expect(html).toContain('>Proteínas</a>');
      expect(html).not.toContain('Portada');
    },
  );

  it('has the two headings, the terms first and then the categories', async () => {
    const html = await render('links');
    expect(html).toContain('>Populares</h2>');
    expect(html).toContain('>Categorías</h2>');
    expect(html.indexOf('Populares')).toBeLessThan(html.indexOf('Categorías'));
  });
});
