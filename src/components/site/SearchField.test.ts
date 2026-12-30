import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import SearchField from './SearchField.astro';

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

/** The opening tag of the first element whose opening tag matches `pattern`. */
function openingTag(html: string, pattern: RegExp): string {
  const tag = [...html.matchAll(/<[a-z][^>]*>/g)].find((m) =>
    pattern.test(m[0]),
  );
  if (!tag) throw new Error(`no element matches ${pattern}`);
  return tag[0];
}

/** Every id in the markup. */
function idsOf(html: string): string[] {
  return [...html.matchAll(/ id="([^"]*)"/g)].map((m) => m[1] as string);
}

async function render(idPrefix: string): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(SearchField, { props: { idPrefix } });
}

describe('SearchField', () => {
  it('is a labelled combobox whose ids start with the prefix', async () => {
    const html = await render('shop-search');
    const input = openingTag(html, /^<input /);
    expect(input).toContain('id="shop-search-input"');
    expect(input).toContain('role="combobox"');
    expect(input).toContain('aria-expanded="false"');
    expect(input).toContain('aria-controls="shop-search-listbox"');
    expect(input).toContain('aria-autocomplete="list"');
    expect(input).toContain('placeholder="Buscar por producto"');
    expect(html).toMatch(
      /<label for="shop-search-input" class="sr-only">Buscar en la tienda<\/label>/,
    );
    expect(idsOf(html)).toEqual(['shop-search-input']);
  });

  it('names the field q, so a form around it sends the text as the search parameter', async () => {
    const html = await render('shop-search');
    expect(openingTag(html, /^<input /)).toContain(' name="q"');
  });

  it('has the Esc hint and a clear button the script finds', async () => {
    const html = await render('search');
    expect(html).toMatch(/<kbd[^>]*>Esc<\/kbd>/);
    const clear = openingTag(html, /data-search-clear/);
    expect(clear).toContain('aria-label="Borrar búsqueda"');
    expect(clear).toMatch(/ hidden[ >]/);
    expect(html.match(/data-search-input/g)).toHaveLength(1);
  });

  it('pads the dropdown input for the clear button only once it has text, and always for the Esc hint on a fine pointer', async () => {
    const html = await render('search');
    const classes = /class="([^"]*)"/
      .exec(openingTag(html, /^<input /))![1]!
      .replaceAll('&amp;', '&')
      .split(' ');
    const padding = classes.filter((name) => /(^|:)pr-\d+$/.test(name));
    expect(padding).toEqual([
      'pr-4',
      '[&:not(:placeholder-shown)]:pr-14',
      'sm:pointer-fine:pr-28',
      'sm:pointer-fine:[&:not(:placeholder-shown)]:pr-28',
    ]);
  });

  it('has no Esc hint in the inline bar, and its input pads for the clear button only once it has text', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(SearchField, {
      props: { idPrefix: 'shop-search', inline: true },
    });
    expect(html).not.toContain('<kbd');
    const input = openingTag(html, /^<input /);
    expect(input).toContain('pr-4 [&amp;:not(:placeholder-shown)]:pr-14">');
    expect(input).not.toContain('pointer-fine');
    expect(openingTag(html, /data-search-clear/)).toMatch(/ hidden[ >]/);
  });
});
