import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import { parseCopy } from '../../lib/ui/search-panel';
import SearchPanel from './SearchPanel.astro';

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
      { handle: 'whey', collectionHandles: ['proteinas', 'fibras'] },
    ],
    listCollections: async () => [
      { handle: 'frontpage', title: 'Portada' },
      { handle: 'proteinas', title: 'Proteínas' },
      { handle: 'fibras', title: 'Fibras' },
    ],
  },
}));

async function render(): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(SearchPanel);
}

/** The opening tag of the first element whose opening tag matches `pattern`. */
function openingTag(html: string, pattern: RegExp): string {
  const tag = [...html.matchAll(/<[a-z][^>]*>/g)].find((m) =>
    pattern.test(m[0]),
  );
  if (!tag) throw new Error(`no element matches ${pattern}`);
  return tag[0];
}

/** The attribute values of the elements whose opening tag matches `pattern`. */
function attributeOf(
  html: string,
  pattern: RegExp,
  name: string,
): (string | undefined)[] {
  return [...html.matchAll(/<[a-z][^>]*>/g)]
    .filter((m) => pattern.test(m[0]))
    .map((m) => new RegExp(`${name}="([^"]*)"`).exec(m[0])?.[1]);
}

describe('SearchPanel', () => {
  it('starts hidden and out of the layout, and is left out of print', async () => {
    const tag = openingTag(await render(), /^<div id="search-panel"/);
    expect(tag).toMatch(/ hidden[ >]/);
    expect(tag).toContain('absolute');
    expect(tag).toContain('print:hidden');
  });

  it('carries the copy the script needs', async () => {
    const [raw] = attributeOf(
      await render(),
      /^<div id="search-panel"/,
      'data-copy',
    );
    const copy = parseCopy(
      raw?.replaceAll('&#34;', '"').replaceAll('&quot;', '"'),
    );
    expect(copy).toEqual({
      openLabel: 'Buscar productos',
      closeLabel: 'Cerrar búsqueda',
      emptyText: 'Nada para «{q}»',
      resultCount: { one: '{n} resultado', many: '{n} resultados' },
      viewAllLabel: 'Ver todos ({n})',
      minCharsHint: 'Escribe {min} letras',
      fromLabel: 'Desde',
    });
  });

  it.each([
    'data-search-input',
    'data-search-clear',
    'data-search-live',
    'data-search-idle',
    'data-search-hint',
    'data-search-results',
    'data-search-empty',
    'data-search-list',
    'data-search-count',
    'data-search-view-top',
    'data-search-view-all',
    'data-search-option',
  ])('has the %s part the script looks for, once', async (hook) => {
    const html = await render();
    expect(
      html.match(new RegExp(`<[a-z]+[^>]* ${hook}[ =>]`, 'g')),
    ).toHaveLength(1);
  });

  it('puts the hint and the empty message above the chips', async () => {
    const html = await render();
    const chips = html.indexOf('data-search-idle');
    expect(html.indexOf('data-search-hint')).toBeLessThan(chips);
    expect(html.indexOf('data-search-empty')).toBeLessThan(chips);
    expect(html.indexOf('data-search-hint')).toBeGreaterThan(0);
  });

  it('wires the field as a combobox over the listbox, with a label', async () => {
    const html = await render();
    const input = openingTag(html, /^<input /);
    expect(input).toContain('role="combobox"');
    expect(input).toContain('aria-expanded="false"');
    expect(input).toContain('aria-autocomplete="list"');
    expect(input).toContain('aria-controls="search-listbox"');
    expect(input).toContain('placeholder="Buscar por producto"');
    const list = openingTag(html, /^<ul id="search-listbox"/);
    expect(list).toContain('role="listbox"');
    expect(list).toContain('aria-label="Resultados de la búsqueda"');
    expect(html).toMatch(
      /<label for="search-input"[^>]*>Buscar en la tienda<\/label>/,
    );
    expect(input).toContain('id="search-input"');
    expect(html).toMatch(/<kbd[^>]*>Esc<\/kbd>/);
    expect(openingTag(html, /data-search-clear/)).toContain(
      'aria-label="Borrar búsqueda"',
    );
    expect(openingTag(html, /data-search-live/)).toContain(
      'aria-live="polite"',
    );
  });

  it('lists the popular terms as buttons that carry the term', async () => {
    const html = await render();
    expect(
      attributeOf(
        html,
        /^<button type="button" data-search-term/,
        'data-search-term',
      ),
    ).toEqual(['proteína', 'creatina']);
    expect(html).toMatch(/<h2[^>]*>Populares<\/h2>/);
  });

  it('lists the categories in catalog order, without the front page, as links', async () => {
    const html = await render();
    expect(attributeOf(html, /^<a href="\/tienda\/[a-z]+\/"/, 'href')).toEqual([
      '/tienda/proteinas/',
      '/tienda/fibras/',
    ]);
    expect(html).not.toContain('Portada');
    expect(html).toMatch(/<h2[^>]*>Categorías<\/h2>/);
  });

  it('has a row template with the parts of a result', async () => {
    const html = await render();
    const template = html.slice(
      html.indexOf('<template'),
      html.indexOf('</template>'),
    );
    expect(template).toContain('role="option"');
    expect(template).toContain('tabindex="-1"');
    for (const hook of [
      'data-title',
      'data-brand',
      'data-from',
      'data-price',
      '<img ',
    ]) {
      expect(template).toContain(hook);
    }
  });
});
