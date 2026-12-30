import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SearchBody from './SearchBody.astro';

/** Settings values a test changes for one render (a top label, or one left out of the cached file). */
let searchOverrides: Record<string, unknown> = {};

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
  getSettings: async (kind: string) =>
    kind === 'search' ? { ...SEARCH, ...searchOverrides } : CARD,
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

async function render(
  idPrefix: string,
  wrapperClass?: string,
): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(SearchBody, {
    props: { idPrefix, class: wrapperClass },
  });
}

describe('SearchBody', () => {
  afterEach(() => {
    searchOverrides = {};
  });

  it('has the listbox with the prefix in its id, and the parts the script looks for once', async () => {
    const html = await render('shop-search');
    const list = openingTag(html, /^<ul id=/);
    expect(list).toContain('id="shop-search-listbox"');
    expect(list).toContain('role="listbox"');
    expect(list).toContain('aria-label="Resultados de la búsqueda"');
    for (const hook of [
      'data-search-idle',
      'data-search-hint',
      'data-search-empty',
      'data-search-results',
      'data-search-list',
      'data-search-count',
      'data-search-view-top',
      'data-search-view-all',
      'data-search-option',
    ]) {
      expect(
        html.match(new RegExp(`<[a-z]+[^>]* ${hook}[ =>]`, 'g')),
      ).toHaveLength(1);
    }
    expect(idsOf(html)).toEqual(['shop-search-listbox']);
  });

  it('renders the "see all" link with its base label, which the script replaces by the text with the count', async () => {
    const html = await render('x');
    const link = html.match(/<a[^>]* data-search-view-all[^>]*>([^<]*)<\/a>/);
    expect(link?.[1]).toBe('Ver todos');
    expect(link?.[0]).toContain('href="/tienda/"');
    expect(link?.[0]).toContain('hidden');
    expect(html).not.toContain('{n}');
  });

  it('renders the link at the top, beside the count and above the list, hidden until the script shows it', async () => {
    const html = await render('x');
    const link = html.match(/<a[^>]* data-search-view-top[^>]*>([^<]*)<\/a>/);
    expect(link?.[1]).toBe('Ver todos');
    expect(link?.[0]).toContain('href="/tienda/"');
    expect(link?.[0]).toContain('hidden');
    expect(link?.[0]).toContain('data-press="chip"');
    const count = html.indexOf('data-search-count');
    const top = html.indexOf('data-search-view-top');
    expect(top).toBeGreaterThan(count);
    expect(top).toBeLessThan(html.indexOf('data-search-list'));
  });

  it('uses the top label from the settings, and the base label when that one is missing', async () => {
    searchOverrides = { viewAllTopLabel: 'Ver resultados' };
    expect(await render('x')).toContain('>Ver resultados</a>');
    searchOverrides = { viewAllTopLabel: undefined };
    expect(await render('x')).toContain('>Ver todos</a>');
  });

  it('keeps the results to a column of 640 pixels, and the idle sections the full width', async () => {
    const html = await render('x');
    expect(openingTag(html, /data-search-results/)).toContain(
      'class="max-w-[640px]"',
    );
    expect(openingTag(html, /data-search-idle/)).not.toContain('max-w');
  });

  it('puts the class it is given on the wrapper of the sections, and none otherwise', async () => {
    expect(await render('x', 'mt-4')).toMatch(/^<div class="mt-4"/);
    expect(await render('x')).toMatch(/^<div>/);
  });

  it('lists the popular terms and the categories, without the front page', async () => {
    const html = await render('x');
    expect(
      [...html.matchAll(/data-search-term="([^"]*)"/g)].map((m) => m[1]),
    ).toEqual(['proteína', 'creatina']);
    expect(html).toContain('href="/tienda/proteinas/"');
    expect(html).not.toContain('Portada');
  });

  it('has the row template with the parts of a result', async () => {
    const html = await render('x');
    const template = html.slice(
      html.indexOf('<template'),
      html.indexOf('</template>'),
    );
    for (const hook of [
      'role="option"',
      'tabindex="-1"',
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
