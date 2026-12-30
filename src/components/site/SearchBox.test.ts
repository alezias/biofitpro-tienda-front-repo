import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import { parseCopy } from '../../lib/ui/search-panel';
import SearchBox from './SearchBox.astro';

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

async function render(mode: 'dropdown' | 'inline', idPrefix: string) {
  const container = await AstroContainer.create();
  return container.renderToString(SearchBox, { props: { mode, idPrefix } });
}

describe('SearchBox: dropdown', () => {
  it('is not a form: the header panel opens the results by script', async () => {
    expect(await render('dropdown', 'search')).not.toContain('<form');
  });

  it('is the header panel: hidden, out of the layout, with the prefix in every id', async () => {
    const html = await render('dropdown', 'search');
    const root = openingTag(html, /^<div id="search-panel"/);
    expect(root).toMatch(/ hidden[ >]/);
    expect(root).toContain('data-mode="dropdown"');
    expect(root).toContain('data-id-prefix="search"');
    expect(root).toContain('pointer-events-none absolute inset-x-0 top-full');
    expect(idsOf(html)).toEqual([
      'search-panel',
      'search-input',
      'search-live',
      'search-listbox',
    ]);
  });

  it('wraps the field and the body in the card, with the body below the field', async () => {
    const html = await render('dropdown', 'search');
    expect(html).toContain('page-container pb-4 pt-2');
    expect(html).toContain('class="mt-4"');
    expect(html.indexOf('data-search-input')).toBeLessThan(
      html.indexOf('data-search-hint'),
    );
  });

  it('takes any prefix', async () => {
    const html = await render('dropdown', 'menu-search');
    expect(idsOf(html)).toEqual([
      'menu-search-panel',
      'menu-search-input',
      'menu-search-live',
      'menu-search-listbox',
    ]);
    expect(html).toContain('aria-controls="menu-search-listbox"');
    expect(html).toContain('<label for="menu-search-input"');
  });
});

describe('SearchBox: inline', () => {
  it('shows the field and hides only the popover, which sits under the field and over the page', async () => {
    const html = await render('inline', 'shop-search');
    const root = openingTag(html, /^<div data-search-panel/);
    expect(root).not.toMatch(/ hidden[ >]/);
    expect(root).toContain('data-mode="inline"');
    expect(root).toContain('data-id-prefix="shop-search"');
    expect(root).toContain('relative');
    expect(root).toContain('print:hidden');
    const popover = openingTag(html, /data-search-popover/);
    expect(popover).toMatch(/ hidden[ >]/);
    expect(popover).toContain('id="shop-search-panel"');
    for (const part of [
      'absolute',
      'inset-x-0',
      'top-full',
      'z-30',
      'overflow-y-auto',
      'max-h-[min(28rem,calc(100dvh-14rem))]',
    ]) {
      expect(popover).toContain(part);
    }
    expect(html.indexOf('data-search-input')).toBeLessThan(
      html.indexOf('data-search-popover'),
    );
  });

  it('is a GET form to the search page, so without scripts Enter opens the results', async () => {
    const html = await render('inline', 'shop-search');
    const form = openingTag(html, /^<form /);
    expect(form).toContain('action="/buscar/"');
    expect(form).toContain('method="get"');
    expect(form).toContain('role="search"');
    expect(form).toContain('aria-label="Buscar en la tienda"');
    expect(html.indexOf('<form')).toBeLessThan(
      html.indexOf('data-search-panel'),
    );
    expect(html.indexOf('data-search-popover')).toBeLessThan(
      html.indexOf('</form>'),
    );
    expect(html.match(/<form /g)).toHaveLength(1);
  });

  it('has no button that would submit the form, apart from the field itself', async () => {
    const html = await render('inline', 'shop-search');
    const buttons = [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0]);
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) expect(button).toContain('type="button"');
  });

  it('keeps the field, the live region and the rows apart from the popover as the script expects', async () => {
    const html = await render('inline', 'shop-search');
    const popover = html.slice(html.indexOf('data-search-popover'));
    expect(popover).not.toContain('data-search-input');
    expect(popover).not.toContain('data-search-live');
    for (const hook of [
      'data-search-idle',
      'data-search-hint',
      'data-search-empty',
      'data-search-results',
      'data-search-list',
      'data-search-option',
    ]) {
      expect(popover).toContain(hook);
    }
    expect(openingTag(html, /data-search-input/)).toContain(
      'aria-controls="shop-search-listbox"',
    );
    expect(idsOf(html)).toEqual([
      'shop-search-input',
      'shop-search-live',
      'shop-search-panel',
      'shop-search-listbox',
    ]);
  });

  it('carries the copy for the script', async () => {
    const html = await render('inline', 'shop-search');
    const raw = /data-copy="([^"]*)"/.exec(
      openingTag(html, /^<div data-search-panel/),
    )?.[1];
    expect(
      parseCopy(raw?.replaceAll('&#34;', '"').replaceAll('&quot;', '"')),
    ).toEqual({
      openLabel: 'Buscar productos',
      closeLabel: 'Cerrar búsqueda',
      emptyText: 'Nada para «{q}»',
      resultCount: { one: '{n} resultado', many: '{n} resultados' },
      viewAllLabel: 'Ver todos ({n})',
      minCharsHint: 'Escribe {min} letras',
      fromLabel: 'Desde',
    });
  });
});

describe('SearchBox: two on one page', () => {
  it('has no id twice and no label pointing at the other', async () => {
    const header = await render('dropdown', 'header-search');
    const inline = await render('inline', 'shop-search');
    const ids = [...idsOf(header), ...idsOf(inline)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(8);
    expect(header).not.toContain('shop-search');
    expect(inline).not.toContain('header-search');
    expect(header).toContain('<label for="header-search-input"');
    expect(inline).toContain('<label for="shop-search-input"');
  });
});
