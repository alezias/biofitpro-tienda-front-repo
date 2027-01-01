// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDrawer } from './drawer';
import { panelToOpen, startPreviewReveal } from './preview-reveal';
import { initSearchBoxes } from './search-panel';

const COPY = JSON.stringify({
  openLabel: 'Abrir',
  closeLabel: 'Cerrar',
  emptyText: 'Nada para «{q}».',
  resultCount: { one: '{n} resultado', many: '{n} resultados' },
  viewAllLabel: 'Ver todos ({n})',
  minCharsHint: 'Escribe {min} letras',
  fromLabel: 'Desde',
}).replaceAll('"', '&quot;');

// The page the preview shows: the cart and the phone menu with their triggers, the header with the
// search button and its dropdown panel (the same hooks as SearchBox.astro), and a field of the form.
const PAGE = `
  <header id="site-header">
    <a id="header-link" href="/">Inicio</a>
    <button id="cart-button" type="button" aria-expanded="false">Carrito</button>
    <button id="nav-button" type="button" aria-expanded="false">Menú</button>
    <button id="search-button" type="button" aria-controls="search-panel" aria-expanded="false" aria-label="Abrir">Buscar</button>
    <div id="search-panel" data-search-panel data-mode="dropdown" data-id-prefix="search" data-copy="${COPY}" hidden>
      <input id="search-input" data-search-input role="combobox" aria-expanded="false" aria-controls="search-listbox" />
      <button type="button" data-search-clear hidden>x</button>
      <p id="search-live" data-search-live role="status"></p>
      <div data-search-idle><button type="button" data-search-term="proteína">proteína</button></div>
      <p data-search-hint hidden></p>
      <p data-search-empty hidden></p>
      <div data-search-results hidden>
        <p data-search-count></p>
        <a data-search-view-top href="/buscar/" hidden>Ver todos</a>
        <ul id="search-listbox" role="listbox" data-search-list></ul>
        <a data-search-view-all href="/buscar/" hidden>Ver todos</a>
      </div>
      <template data-search-option>
        <li role="option" aria-selected="false"><a href="/" tabindex="-1"><span><img alt="" /></span>
          <span data-brand></span><span data-title></span><span data-from></span><span data-price></span></a></li>
      </template>
    </div>
  </header>
  <aside id="cart-drawer"><p id="cart-text">Carrito vacío</p><button id="cart-close" type="button">Cerrar</button></aside>
  <div id="cart-backdrop"></div>
  <aside id="nav-drawer"><a id="nav-link" href="/">Inicio</a></aside>
  <div id="nav-backdrop"></div>
  <input id="field" />`;

const el = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

/** Starts the panels as the page's scripts do, then the reveal as the preview does. */
function mountPage() {
  document.body.innerHTML = PAGE;
  createDrawer({
    panel: el('cart-drawer'),
    backdrop: el('cart-backdrop'),
    trigger: el('cart-button'),
    openClass: 'cart-open',
    initialFocus: el('cart-close'),
  });
  createDrawer({
    panel: el('nav-drawer'),
    backdrop: el('nav-backdrop'),
    trigger: el('nav-button'),
    openClass: 'nav-open',
  });
  initSearchBoxes();
  startPreviewReveal();
  el<HTMLInputElement>('field').focus();
}

/** The event the preview sends for a field. */
function reveal(detail: {
  document?: string;
  element?: Element | null;
}): ReturnType<typeof vi.fn> {
  const waitUntil = vi.fn();
  document.dispatchEvent(
    new CustomEvent('cms:reveal', { detail: { ...detail, waitUntil } }),
  );
  return waitUntil;
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.className = '';
  document.body.innerHTML = '';
});

describe('cms:reveal', () => {
  it('opens the cart for a cart text, closes the phone menu, and keeps the focus in the form', () => {
    mountPage();
    const waitUntil = reveal({
      document: 'settings/cart',
      element: el('cart-text'),
    });
    expect(document.body.classList.contains('cart-open')).toBe(true);
    expect(document.body.classList.contains('nav-open')).toBe(false);
    expect(el('cart-drawer').hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(el('field'));
    // The same event again, as the preview sends it while the person types: nothing changes.
    reveal({ document: 'settings/cart', element: el('cart-text') });
    expect(document.body.classList.contains('cart-open')).toBe(true);
    expect(document.activeElement).toBe(el('field'));
    expect(waitUntil).toHaveBeenCalledWith(expect.any(Promise));
  });

  it('opens the panel of the edited document when the page has no element for the field', () => {
    mountPage();
    reveal({ document: 'settings/cart', element: el('cart-text') });
    reveal({ document: 'settings/nav-drawer' });
    expect(document.body.classList.contains('nav-open')).toBe(true);
    expect(document.body.classList.contains('cart-open')).toBe(false);
    expect(document.activeElement).toBe(el('field'));
  });

  it('opens nothing for a text in plain sight, and closes the panel that was open', () => {
    mountPage();
    reveal({ document: 'settings/cart', element: el('cart-text') });
    reveal({ document: 'settings/header', element: el('header-link') });
    expect(document.body.classList.contains('cart-open')).toBe(false);
    expect(document.body.classList.contains('nav-open')).toBe(false);
  });

  it('opens the search panel without focusing its field, and reopens it after a patch closed it', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false })),
    );
    mountPage();
    reveal({ document: 'settings/search', element: el('search-live') });
    expect(el('search-panel').hidden).toBe(false);
    expect(el('search-button').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(el('field'));

    // The preview's patch puts the closed panel back, then asks again for the field.
    el('search-panel').hidden = true;
    document.dispatchEvent(new Event('cms:updated'));
    reveal({ document: 'settings/search', element: el('search-live') });
    expect(el('search-panel').hidden).toBe(false);
    expect(el('search-button').getAttribute('aria-expanded')).toBe('true');
  });

  it('closes every panel when no field is edited', () => {
    mountPage();
    reveal({ document: 'settings/cart', element: el('cart-text') });
    reveal({});
    expect(document.body.classList.contains('cart-open')).toBe(false);
    expect(document.activeElement).toBe(el('field'));
  });
});

describe('panelToOpen', () => {
  it('picks the panel by element first, and by document only when there is none', () => {
    const cart = document.createElement('aside');
    const text = document.createElement('p');
    cart.append(text);
    const panels = [
      { document: 'settings/cart', element: cart, reveal: vi.fn() },
      {
        document: 'settings/nav-drawer',
        element: document.createElement('aside'),
        reveal: vi.fn(),
      },
    ];
    expect(
      panelToOpen({ document: 'settings/nav-drawer', element: text }, panels),
    ).toBe(panels[0]);
    expect(
      panelToOpen({ document: 'settings/nav-drawer', element: null }, panels),
    ).toBe(panels[1]);
    // No document means no field is edited: nothing opens, even with an element.
    expect(panelToOpen({ element: text }, panels)).toBeUndefined();
  });
});
