// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initListing, SEARCH_DEBOUNCE_MS } from './listing';

const OPTIONS = [
  ['popular', 'Más pedidos'],
  ['price-asc', 'Precio: menor a mayor'],
  ['price-desc', 'Precio: mayor a menor'],
] as const;

/**
 * The listing markup the page renders: every card in catalog order, each with its search text, and the
 * sort menu in place and the search field invisible until the script runs.
 */
function listingMarkup(
  prices: readonly number[],
  pageSize = '12',
  texts: readonly string[] = [],
): string {
  const cards = prices
    .map(
      (price, index) =>
        `<div data-listing-card data-index="${index}" data-price="${price}" data-search="${texts[index] ?? ''}"><span>Producto ${index}</span></div>`,
    )
    .join('');
  const options = OPTIONS.map(
    ([value, label]) => `<option value="${value}">${label}</option>`,
  ).join('');
  return `<div data-listing data-page-size="${pageSize}" data-count-template="Mostrando {shown} de {total} productos" data-query-count-one="{n} resultado para «{q}»" data-query-count-many="{n} resultados para «{q}»" data-empty-search="No encontramos productos para «{q}». Prueba con otra palabra.">
    <div data-listing-sort-field><select data-listing-sort>${options}</select></div>
    <div data-listing-search-field class="invisible"><form data-listing-search-form method="get" action="/tienda/"><input type="search" name="q" data-listing-search /><button type="button" data-listing-search-clear class="hidden">Borrar búsqueda</button></form></div>
    <p data-listing-count>Mostrando ${prices.length} de ${prices.length} productos</p>
    <div data-listing-grid>${cards}</div>
    <div data-listing-empty class="hidden"><p data-listing-empty-text></p><div data-listing-empty-clear><button type="button">Borrar búsqueda</button></div></div>
    <div data-listing-more class="hidden"><button type="button">Ver más productos</button></div>
  </div>`;
}

function mountListing(
  prices: readonly number[],
  pageSize?: string,
  texts?: readonly string[],
): HTMLElement {
  document.body.innerHTML = listingMarkup(prices, pageSize, texts);
  return document.querySelector<HTMLElement>('[data-listing]')!;
}

const PRICES = [30, 10, 20, 10, 40, 5, 25, 15, 35, 45, 50, 12, 8, 60, 22];

/** The catalog positions of the cards in DOM order. */
function domOrder(root: HTMLElement): number[] {
  return [...root.querySelectorAll<HTMLElement>('[data-listing-card]')].map(
    (card) => Number(card.dataset.index),
  );
}

/** The catalog positions of the cards that are not hidden, in DOM order. */
function visibleOrder(root: HTMLElement): number[] {
  return [...root.querySelectorAll<HTMLElement>('[data-listing-card]')]
    .filter((card) => !card.classList.contains('hidden'))
    .map((card) => Number(card.dataset.index));
}

function countText(root: HTMLElement): string {
  return root.querySelector('[data-listing-count]')!.textContent;
}

function isHidden(root: HTMLElement, selector: string): boolean {
  return root.querySelector(selector)!.classList.contains('hidden');
}

function choose(root: HTMLElement, value: string): void {
  const select = root.querySelector<HTMLSelectElement>('[data-listing-sort]')!;
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

function clickMore(root: HTMLElement): void {
  root.querySelector<HTMLButtonElement>('[data-listing-more] button')!.click();
}

beforeEach(() => {
  window.history.replaceState(null, '', '/tienda/');
});

describe('initListing: first page and load more', () => {
  it('hides the cards past the first 12 and shows the button', () => {
    const root = mountListing(PRICES);
    initListing(root);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(isHidden(root, '[data-listing-more]')).toBe(false);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
  });

  it('keeps every card and hides the button when the list fits one page', () => {
    const root = mountListing([10, 20, 30, 40, 50]);
    initListing(root);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4]);
    expect(isHidden(root, '[data-listing-more]')).toBe(true);
    expect(countText(root)).toBe('Mostrando 5 de 5 productos');
  });

  it('shows the next page on each click, and stops at the last product', () => {
    const root = mountListing(Array.from({ length: 30 }, (_, i) => i + 1));
    initListing(root);
    clickMore(root);
    expect(visibleOrder(root)).toHaveLength(24);
    expect(countText(root)).toBe('Mostrando 24 de 30 productos');
    clickMore(root);
    expect(visibleOrder(root)).toHaveLength(30);
    expect(countText(root)).toBe('Mostrando 30 de 30 productos');
    expect(isHidden(root, '[data-listing-more]')).toBe(true);
  });

  it('uses the page size from the markup', () => {
    const root = mountListing(PRICES, '5');
    initListing(root);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4]);
    expect(countText(root)).toBe('Mostrando 5 de 15 productos');
  });

  it.each(['0', '-3', '2.5', 'abc', ''])(
    'uses 12 per page when the page size is %j',
    (pageSize) => {
      const root = mountListing(PRICES, pageSize);
      initListing(root);
      expect(visibleOrder(root)).toHaveLength(12);
    },
  );
});

describe('initListing: sort', () => {
  it('leaves the sort menu as the markup has it: shown, with no hidden or invisible class', () => {
    const root = mountListing(PRICES);
    const field = root.querySelector('[data-listing-sort-field]')!;
    expect(field.className).toBe('');
    initListing(root);
    expect(field.className).toBe('');
  });

  it('orders the cards by price, lowest first, and shows the first 12 of that order', () => {
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-asc');
    expect(domOrder(root)).toEqual([
      5, 12, 1, 3, 11, 7, 2, 14, 6, 0, 8, 4, 9, 10, 13,
    ]);
    expect(visibleOrder(root)).toEqual([5, 12, 1, 3, 11, 7, 2, 14, 6, 0, 8, 4]);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
  });

  it('orders the cards by price, highest first, keeping catalog order on ties', () => {
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-desc');
    expect(domOrder(root)).toEqual([
      13, 10, 9, 4, 8, 0, 6, 14, 2, 7, 11, 1, 3, 12, 5,
    ]);
    expect(visibleOrder(root)).toEqual([
      13, 10, 9, 4, 8, 0, 6, 14, 2, 7, 11, 1,
    ]);
  });

  it('goes back to the catalog order for "Más pedidos"', () => {
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-desc');
    choose(root, 'popular');
    expect(domOrder(root)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    ]);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('keeps the chosen sort when the next page is loaded', () => {
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-desc');
    clickMore(root);
    expect(visibleOrder(root)).toEqual([
      13, 10, 9, 4, 8, 0, 6, 14, 2, 7, 11, 1, 3, 12, 5,
    ]);
    expect(countText(root)).toBe('Mostrando 15 de 15 productos');
  });

  it('ignores a value the listing does not know', () => {
    const root = mountListing(PRICES);
    initListing(root);
    const select = root.querySelector<HTMLSelectElement>(
      '[data-listing-sort]',
    )!;
    const option = document.createElement('option');
    option.value = 'title';
    select.appendChild(option);
    choose(root, 'title');
    expect(domOrder(root)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    ]);
    expect(window.location.search).toBe('');
  });
});

describe('initListing: the sort in the address', () => {
  it('writes the sort to ?orden= and removes it for "Más pedidos"', () => {
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-asc');
    expect(window.location.search).toBe('?orden=price-asc');
    choose(root, 'popular');
    expect(window.location.search).toBe('');
  });

  it('keeps the other query parameters', () => {
    window.history.replaceState(null, '', '/tienda/?ref=mail');
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-desc');
    expect(window.location.search).toBe('?ref=mail&orden=price-desc');
  });

  it('opens in the sort named in the address', () => {
    window.history.replaceState(null, '', '/tienda/?orden=price-desc');
    const root = mountListing(PRICES);
    initListing(root);
    expect(
      root.querySelector<HTMLSelectElement>('[data-listing-sort]')!.value,
    ).toBe('price-desc');
    expect(visibleOrder(root)).toEqual([
      13, 10, 9, 4, 8, 0, 6, 14, 2, 7, 11, 1,
    ]);
  });

  it('opens in catalog order, and leaves the address alone, for an unknown sort', () => {
    window.history.replaceState(null, '', '/tienda/?orden=bogus');
    const root = mountListing(PRICES);
    initListing(root);
    expect(
      root.querySelector<HTMLSelectElement>('[data-listing-sort]')!.value,
    ).toBe('popular');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(window.location.search).toBe('?orden=bogus');
  });
});

/** The search text of each card, in catalog order (the data-search attributes). */
const TEXTS = [
  'whey gold',
  'creatina monohidrato',
  'whey monverd',
  'omega 3',
  'proteina vegana',
  'whey chocolate',
  'vitamina c',
  'creatina creapure',
  'colageno',
  'magnesio',
  'whey vainilla',
  'omega 3 limon',
  'vitamina d',
  'bcaa',
  'whey fresa',
];

/** Thirty cards, the even ones "vitamina c" (15 matches) and the odd ones "omega". */
function pagedMarkup(): HTMLElement {
  const prices = Array.from({ length: 30 }, (_, index) => index + 1);
  const texts = prices.map((_, index) =>
    index % 2 === 0 ? 'vitamina c' : 'omega',
  );
  return mountListing(prices, undefined, texts);
}

function searchInput(root: HTMLElement): HTMLInputElement {
  return root.querySelector<HTMLInputElement>('[data-listing-search]')!;
}

/** Types into the search field, as the buyer does: the value changes and an input event follows. */
function typeQuery(root: HTMLElement, text: string): void {
  const input = searchInput(root);
  input.value = text;
  input.dispatchEvent(new Event('input'));
}

/** Submits the search form, as Enter in the field does. Returns the event, to see whether the page prevented the submit. */
function submitSearch(root: HTMLElement): Event {
  const event = new Event('submit', { cancelable: true });
  root
    .querySelector<HTMLFormElement>('[data-listing-search-form]')!
    .dispatchEvent(event);
  return event;
}

function clickFieldClear(root: HTMLElement): void {
  root.querySelector<HTMLButtonElement>('[data-listing-search-clear]')!.click();
}

function clickEmptyClear(root: HTMLElement): void {
  root
    .querySelector<HTMLButtonElement>('[data-listing-empty-clear] button')!
    .click();
}

function emptyText(root: HTMLElement): string {
  return root.querySelector('[data-listing-empty-text]')!.textContent;
}

function isEmptyShown(root: HTMLElement): boolean {
  return !root
    .querySelector('[data-listing-empty]')!
    .classList.contains('hidden');
}

function isFieldClearShown(root: HTMLElement): boolean {
  return !root
    .querySelector('[data-listing-search-clear]')!
    .classList.contains('hidden');
}

/** The q parameter of the address, or null when there is none. */
function queryInAddress(): string | null {
  return new URL(window.location.href).searchParams.get('q');
}

/** The errors thrown by the listeners that `action` runs, so a listener that fails shows up in a test. */
function errorsOf(action: () => void): unknown[] {
  const errors: unknown[] = [];
  const onError = (event: ErrorEvent): void => {
    errors.push(event.error);
    event.preventDefault();
  };
  window.addEventListener('error', onError);
  try {
    action();
  } finally {
    window.removeEventListener('error', onError);
  }
  return errors;
}

describe('initListing: the search in the address', () => {
  it('opens filtered by ?q=, with the field showing the text', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    expect(searchInput(root).value).toBe('whey');
    expect(visibleOrder(root)).toEqual([0, 2, 5, 10, 14]);
    expect(countText(root)).toBe('5 resultados para «whey»');
    expect(isEmptyShown(root)).toBe(false);
    expect(isFieldClearShown(root)).toBe(true);
  });

  it('opens with every product, an empty field and no clear button when there is no ?q=', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    expect(searchInput(root).value).toBe('');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    expect(isFieldClearShown(root)).toBe(false);
  });

  it('opens filtered and sorted by ?q=whey&orden=price-desc', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey&orden=price-desc');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    expect(
      root.querySelector<HTMLSelectElement>('[data-listing-sort]')!.value,
    ).toBe('price-desc');
    expect(visibleOrder(root)).toEqual([10, 0, 14, 2, 5]);
    expect(countText(root)).toBe('5 resultados para «whey»');
  });

  it('opens with the same result when the parameters come in the other order', () => {
    window.history.replaceState(null, '', '/tienda/?orden=price-asc&q=whey');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    expect(visibleOrder(root)).toEqual([5, 2, 14, 0, 10]);
  });

  it('reads the text as it is in the address, with its case and spaces', () => {
    window.history.replaceState(null, '', '/tienda/?q=Whey%20Monverd');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    expect(searchInput(root).value).toBe('Whey Monverd');
    expect(visibleOrder(root)).toEqual([2]);
    expect(countText(root)).toBe('1 resultado para «Whey Monverd»');
  });

  it('writes the sort after the query in the address, and keeps the query', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    choose(root, 'price-asc');
    expect(window.location.search).toBe('?q=whey&orden=price-asc');
    expect(visibleOrder(root)).toEqual([5, 2, 14, 0, 10]);
  });
});

describe('initListing: typing in the search field', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits 250 ms after the last key, then filters and writes ?q=', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, 'whey');
    vi.advanceTimersByTime(249);
    expect(window.location.search).toBe('');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    vi.advanceTimersByTime(1);
    expect(window.location.search).toBe('?q=whey');
    expect(visibleOrder(root)).toEqual([0, 2, 5, 10, 14]);
    expect(countText(root)).toBe('5 resultados para «whey»');
  });

  it('starts the wait again with each key press', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, 'w');
    vi.advanceTimersByTime(200);
    typeQuery(root, 'wh');
    vi.advanceTimersByTime(200);
    expect(window.location.search).toBe('');
    vi.advanceTimersByTime(50);
    expect(window.location.search).toBe('?q=wh');
  });

  it('filters at once on Enter, prevents the submit and cancels the wait', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, 'whey');
    const event = submitSearch(root);
    expect(event.defaultPrevented).toBe(true);
    expect(window.location.search).toBe('?q=whey');
    expect(visibleOrder(root)).toEqual([0, 2, 5, 10, 14]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shows the field clear button only while the field has text', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    expect(isFieldClearShown(root)).toBe(false);
    typeQuery(root, 'w');
    expect(isFieldClearShown(root)).toBe(true);
    typeQuery(root, '');
    expect(isFieldClearShown(root)).toBe(false);
  });

  it('keeps the list unfiltered for a query too short to search, and writes it to ?q=', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, 'w');
    vi.advanceTimersByTime(250);
    expect(window.location.search).toBe('?q=w');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
  });

  it('writes ?q= after the other parameters of the address', () => {
    window.history.replaceState(null, '', '/tienda/?orden=price-asc&ref=mail');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, 'whey');
    vi.advanceTimersByTime(250);
    expect(window.location.search).toBe('?orden=price-asc&ref=mail&q=whey');
  });

  it('exposes the wait as 250 ms', () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(250);
  });
});

describe('initListing: the search with the sort and the pager', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the query when the sort changes, and the sort when the query changes', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    choose(root, 'price-asc');
    expect(window.location.search).toBe('?q=whey&orden=price-asc');
    expect(visibleOrder(root)).toEqual([5, 2, 14, 0, 10]);
    typeQuery(root, 'omega');
    vi.advanceTimersByTime(250);
    expect(window.location.search).toBe('?q=omega&orden=price-asc');
    expect(visibleOrder(root)).toEqual([3, 11]);
    expect(countText(root)).toBe('2 resultados para «omega»');
  });

  it('removes ?orden= for "Más pedidos" and keeps ?q=', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey&orden=price-desc');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    choose(root, 'popular');
    expect(window.location.search).toBe('?q=whey');
    expect(visibleOrder(root)).toEqual([0, 2, 5, 10, 14]);
  });

  it('pages through the filtered list only', () => {
    const root = pagedMarkup();
    initListing(root);
    typeQuery(root, 'vitamina');
    vi.advanceTimersByTime(250);
    expect(visibleOrder(root)).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22,
    ]);
    expect(countText(root)).toBe('15 resultados para «vitamina»');
    expect(isHidden(root, '[data-listing-more]')).toBe(false);
    clickMore(root);
    expect(visibleOrder(root)).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28,
    ]);
    expect(isHidden(root, '[data-listing-more]')).toBe(true);
  });

  it('starts again from the first page when the query changes', () => {
    const root = pagedMarkup();
    initListing(root);
    clickMore(root);
    expect(visibleOrder(root)).toHaveLength(24);
    typeQuery(root, 'vitamina');
    vi.advanceTimersByTime(250);
    expect(visibleOrder(root)).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22,
    ]);
    expect(countText(root)).toBe('15 resultados para «vitamina»');
  });
});

describe('initListing: the empty state and clearing the search', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the empty state with the text searched, and no product', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, 'xyz');
    vi.advanceTimersByTime(250);
    expect(visibleOrder(root)).toEqual([]);
    expect(isEmptyShown(root)).toBe(true);
    expect(emptyText(root)).toBe(
      'No encontramos productos para «xyz». Prueba con otra palabra.',
    );
    expect(countText(root)).toBe('0 resultados para «xyz»');
    expect(isHidden(root, '[data-listing-more]')).toBe(true);
  });

  it('hides the empty state again when a search finds products', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, 'xyz');
    vi.advanceTimersByTime(250);
    typeQuery(root, 'whey');
    vi.advanceTimersByTime(250);
    expect(isEmptyShown(root)).toBe(false);
  });

  it('restores the full list and removes ?q= from the empty state, with focus on the field', () => {
    window.history.replaceState(null, '', '/tienda/?q=xyz');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    clickEmptyClear(root);
    expect(searchInput(root).value).toBe('');
    expect(window.location.search).toBe('');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(isEmptyShown(root)).toBe(false);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    expect(document.activeElement).toBe(searchInput(root));
  });

  it('restores the full list from the field clear button and keeps the sort', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey&orden=price-desc');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    clickFieldClear(root);
    expect(window.location.search).toBe('?orden=price-desc');
    expect(visibleOrder(root)).toEqual([
      13, 10, 9, 4, 8, 0, 6, 14, 2, 7, 11, 1,
    ]);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    expect(isFieldClearShown(root)).toBe(false);
    expect(document.activeElement).toBe(searchInput(root));
  });

  it('shows the text searched as text, never as markup', () => {
    const hostile = '<img src=x onerror=alert(1)>';
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, hostile);
    vi.advanceTimersByTime(250);
    expect(emptyText(root)).toBe(
      `No encontramos productos para «${hostile}». Prueba con otra palabra.`,
    );
    expect(root.querySelector('img')).toBeNull();
    expect(queryInAddress()).toBe(hostile);
  });

  it('does not read the query as a pattern', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    typeQuery(root, '.*+?()[]{}');
    vi.advanceTimersByTime(250);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    typeQuery(root, 'whey|omega');
    vi.advanceTimersByTime(250);
    expect(visibleOrder(root)).toEqual([]);
    expect(emptyText(root)).toBe(
      'No encontramos productos para «whey|omega». Prueba con otra palabra.',
    );
    expect(countText(root)).toBe('0 resultados para «whey|omega»');
  });
});

describe('initListing: the search field until the script runs', () => {
  it('keeps the search field invisible in the markup, and makes it visible once the script runs', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    const field = root.querySelector('[data-listing-search-field]')!;
    expect(field.className).toBe('invisible');
    initListing(root);
    expect(field.className).toBe('');
  });
});

/** Cards with their search text, in catalog order, and the extra markup after the grid. */
function gridOnly(prices: readonly number[], extra = ''): HTMLElement {
  const cards = prices
    .map(
      (price, index) =>
        `<div data-listing-card data-index="${index}" data-price="${price}" data-search="${TEXTS[index]}"><span>Producto ${index}</span></div>`,
    )
    .join('');
  document.body.innerHTML = `<div data-listing><div data-listing-grid>${cards}</div>${extra}</div>`;
  return document.querySelector<HTMLElement>('[data-listing]')!;
}

const CLEAR_BUTTON =
  '<button type="button" data-listing-search-clear class="hidden">Borrar búsqueda</button>';

describe('initListing: markup with only the grid', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists the first 12 cards with no count, sort, search, pager or empty state', () => {
    const root = gridOnly(PRICES);
    expect(errorsOf(() => initListing(root))).toEqual([]);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('filters by the query in the address with no count, empty state or search field', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey');
    const root = gridOnly(PRICES);
    expect(errorsOf(() => initListing(root))).toEqual([]);
    expect(visibleOrder(root)).toEqual([0, 2, 5, 10, 14]);
  });

  it('empties the search from the clear button when there is no field', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey');
    const root = gridOnly(PRICES, CLEAR_BUTTON);
    initListing(root);
    const clear = root.querySelector<HTMLButtonElement>(
      '[data-listing-search-clear]',
    )!;
    expect(errorsOf(() => clear.click())).toEqual([]);
    expect(window.location.search).toBe('');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(isHidden(root, '[data-listing-search-clear]')).toBe(true);
  });

  it('keeps the clear button hidden when there is no field to hold text', () => {
    const root = gridOnly(PRICES, CLEAR_BUTTON);
    expect(errorsOf(() => initListing(root))).toEqual([]);
    expect(isHidden(root, '[data-listing-search-clear]')).toBe(true);
  });
});

describe('initListing: attributes the markup leaves out', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows an empty count when the page has no count template', () => {
    const root = mountListing(PRICES, undefined, TEXTS);
    root.removeAttribute('data-count-template');
    initListing(root);
    expect(countText(root)).toBe('');
  });

  it('shows an empty count for one product found when the page has no one form', () => {
    window.history.replaceState(null, '', '/tienda/?q=Whey%20Monverd');
    const root = mountListing(PRICES, undefined, TEXTS);
    root.removeAttribute('data-query-count-one');
    initListing(root);
    expect(countText(root)).toBe('');
  });

  it('shows an empty count for several products found when the page has no many form', () => {
    window.history.replaceState(null, '', '/tienda/?q=whey');
    const root = mountListing(PRICES, undefined, TEXTS);
    root.removeAttribute('data-query-count-many');
    initListing(root);
    expect(countText(root)).toBe('');
  });

  it('shows an empty message when the page has no empty-state template', () => {
    window.history.replaceState(null, '', '/tienda/?q=xyz');
    const root = mountListing(PRICES, undefined, TEXTS);
    root.removeAttribute('data-empty-search');
    initListing(root);
    expect(emptyText(root)).toBe('');
    expect(isEmptyShown(root)).toBe(true);
  });

  it('gives a card without a search text no words to match', () => {
    window.history.replaceState(null, '', '/tienda/?q=was');
    const root = mountListing(PRICES, undefined, TEXTS);
    root.querySelector('[data-listing-card]')!.removeAttribute('data-search');
    initListing(root);
    expect(visibleOrder(root)).toEqual([]);
    expect(countText(root)).toBe('0 resultados para «was»');
  });

  it('shows the text searched without the spaces around it', () => {
    window.history.replaceState(null, '', '/tienda/?q=%20%20xyz%20%20');
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root);
    expect(emptyText(root)).toBe(
      'No encontramos productos para «xyz». Prueba con otra palabra.',
    );
    expect(countText(root)).toBe('0 resultados para «xyz»');
  });
});

describe('initListing: the address it writes', () => {
  /** A history that records what the script writes, in place of the browser's. */
  function recordingHistory(): {
    history: Pick<History, 'replaceState' | 'state'>;
    replaceState: ReturnType<typeof vi.fn>;
  } {
    const replaceState = vi.fn();
    return { history: { state: null, replaceState }, replaceState };
  }

  it('writes the sort with an empty title and the state it was given', () => {
    const { history, replaceState } = recordingHistory();
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root, { location: window.location, history });
    choose(root, 'price-asc');
    expect(replaceState).toHaveBeenLastCalledWith(null, '', expect.any(URL));
    expect(new URL(String(replaceState.mock.lastCall?.[2])).search).toBe(
      '?orden=price-asc',
    );
  });

  it('writes the search with an empty title and the state it was given', () => {
    const { history, replaceState } = recordingHistory();
    const root = mountListing(PRICES, undefined, TEXTS);
    initListing(root, { location: window.location, history });
    searchInput(root).value = 'whey';
    submitSearch(root);
    expect(replaceState).toHaveBeenLastCalledWith(null, '', expect.any(URL));
    expect(new URL(String(replaceState.mock.lastCall?.[2])).search).toBe(
      '?q=whey',
    );
  });
});

describe('initListing: markup without a grid', () => {
  it('leaves the controls as they are', () => {
    document.body.innerHTML =
      '<div data-listing><select data-listing-sort><option value="popular">Más pedidos</option></select></div>';
    const root = document.querySelector<HTMLElement>('[data-listing]')!;
    expect(() => initListing(root)).not.toThrow();
    expect(
      root.querySelector<HTMLSelectElement>('[data-listing-sort]')!.value,
    ).toBe('popular');
  });
});
