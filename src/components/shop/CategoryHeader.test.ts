import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import SearchBox from '../site/SearchBox.astro';
import SearchPanel from '../site/SearchPanel.astro';
import CategoryHeader from './CategoryHeader.astro';

const SEARCH = {
  kind: 'search',
  openLabel: 'Buscar productos',
  closeLabel: 'Cerrar búsqueda',
  inputLabel: 'Buscar productos',
  placeholder: 'Buscar por producto',
  escHint: 'Esc',
  clearLabel: 'Borrar búsqueda',
  resultsLabel: 'Resultados de la búsqueda',
  popularLabel: 'Populares',
  categoriesLabel: 'Categorías',
  popular: ['proteína'],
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
    listCollections: async () => [{ handle: 'proteinas', title: 'Proteínas' }],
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

/** Every id in the markup, in order. */
function idsOf(html: string): string[] {
  return [...html.matchAll(/ id="([^"]*)"/g)].map((m) => m[1] as string);
}

async function renderHeader(
  withBar: boolean,
  className?: string,
  description?: string,
) {
  const container = await AstroContainer.create();
  const bar = withBar
    ? await container.renderToString(SearchBox, {
        props: { mode: 'inline', idPrefix: 'shop-search' },
      })
    : undefined;
  return container.renderToString(CategoryHeader, {
    props: {
      title: 'Tienda',
      badge: 'Envío gratis desde $30',
      class: className,
      description,
    },
    slots: bar === undefined ? {} : { search: bar },
  });
}

describe('CategoryHeader without a search bar', () => {
  it('is the band in a one-column grid, with no search box', async () => {
    const html = await renderHeader(false, 'mt-5');
    expect(openingTag(html, /^<div/)).toBe(
      '<div class="grid grid-cols-1 gap-3 mt-5">',
    );
    expect(openingTag(html, /^<header/)).toBe(
      '<header class="grid grid-cols-1 gap-3 text-on-primary xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-center xl:gap-x-8 xl:rounded-card xl:bg-primary xl:px-10 xl:py-3">',
    );
    expect(openingTag(html, /^<div class="flex min-w-0/)).toBe(
      '<div class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-card bg-primary px-5 py-2.5 sm:px-8 md:py-3 xl:col-start-1 xl:row-start-1 xl:bg-transparent xl:p-0">',
    );
    expect(html).not.toContain('data-search-panel');
  });
});

describe('CategoryHeader with the search bar in its slot', () => {
  it('puts the bar above the band below xl, full width, and in the title row from xl, 320 px wide', async () => {
    const html = await renderHeader(true, 'mt-5');
    expect(openingTag(html, /^<header/)).toBe(
      '<header class="grid grid-cols-1 gap-3 text-on-primary xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-center xl:gap-x-8 xl:rounded-card xl:bg-primary xl:px-10 xl:py-3">',
    );
    expect(openingTag(html, /^<div class="w-full/)).toBe(
      '<div class="w-full xl:col-start-2 xl:row-start-1">',
    );
    expect(openingTag(html, /^<div class="flex min-w-0/)).toContain(
      'rounded-card bg-primary',
    );
  });

  it('puts the bar first in the markup, before the title and the badge', async () => {
    const html = await renderHeader(true);
    expect(html.indexOf('data-search-panel')).toBeLessThan(html.indexOf('<h1'));
    expect(html.indexOf('<h1')).toBeLessThan(
      html.indexOf('Envío gratis desde $30'),
    );
    expect(html.indexOf('Envío gratis desde $30')).toBeLessThan(
      html.indexOf('</header>'),
    );
    expect(html.indexOf('</header>')).toBeGreaterThan(
      html.indexOf('data-search-panel'),
    );
    expect(openingTag(html, /^<div data-search-panel/)).toContain(
      'data-mode="inline"',
    );
  });

  it('gives the bar its own ids, apart from the header panel', async () => {
    const container = await AstroContainer.create();
    const panel = await container.renderToString(SearchPanel);
    const page = await renderHeader(true);
    const ids = [...idsOf(panel), ...idsOf(page)];
    expect(ids).toEqual([
      'search-panel',
      'search-input',
      'search-live',
      'search-listbox',
      'shop-search-input',
      'shop-search-live',
      'shop-search-panel',
      'shop-search-listbox',
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('CategoryHeader description', () => {
  it('sits below the band as one muted line clamped to two', async () => {
    const html = await renderHeader(false, undefined, 'Suplementos originales');
    expect(html.indexOf('</header>')).toBeLessThan(
      html.indexOf('Suplementos originales'),
    );
    expect(openingTag(html, /^<p/)).toBe(
      '<p class="line-clamp-2 max-w-[68ch] text-body leading-6 text-ink-muted">',
    );
  });

  it('is left out when the page has none', async () => {
    const html = await renderHeader(false);
    expect(html).not.toContain('line-clamp-2');
  });
});
