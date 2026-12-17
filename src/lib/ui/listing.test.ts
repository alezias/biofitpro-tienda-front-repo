// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { initListing } from './listing';

const OPTIONS = [
  ['popular', 'Más pedidos'],
  ['price-asc', 'Precio: menor a mayor'],
  ['price-desc', 'Precio: mayor a menor'],
] as const;

/** The listing markup the page renders: every card in catalog order, the controls hidden until the script runs. */
function listingMarkup(prices: readonly number[], pageSize = '12'): string {
  const cards = prices
    .map(
      (price, index) =>
        `<div data-listing-card data-index="${index}" data-price="${price}"><span>Producto ${index}</span></div>`,
    )
    .join('');
  const options = OPTIONS.map(
    ([value, label]) => `<option value="${value}">${label}</option>`,
  ).join('');
  return `<div data-listing data-page-size="${pageSize}" data-count-template="Mostrando {shown} de {total} productos">
    <div data-listing-sort-field class="hidden"><select data-listing-sort>${options}</select></div>
    <p data-listing-count>Mostrando ${prices.length} de ${prices.length} productos</p>
    <div data-listing-grid>${cards}</div>
    <div data-listing-more class="hidden"><button type="button">Ver más productos</button></div>
  </div>`;
}

function mountListing(
  prices: readonly number[],
  pageSize?: string,
): HTMLElement {
  document.body.innerHTML = listingMarkup(prices, pageSize);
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
  it('shows the sort menu once the script runs', () => {
    const root = mountListing(PRICES);
    initListing(root);
    expect(isHidden(root, '[data-listing-sort-field]')).toBe(false);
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
