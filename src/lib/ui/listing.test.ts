// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  initListing,
  LISTING_COUNT_EVENT,
  LISTING_HANDLES_EVENT,
  LISTING_READY_ATTRIBUTE,
  LISTING_READY_EVENT,
  type ListingCount,
  type ListingMotion,
} from './listing';

const OPTIONS = [
  ['popular', 'Más pedidos'],
  ['price-asc', 'Precio: menor a mayor'],
  ['price-desc', 'Precio: mayor a menor'],
] as const;

/** The product handle of the first 15 cards, in catalog order. Later cards get one from `handleOf`. */
const HANDLES = [
  'whey-gold',
  'creatina-monohidrato',
  'whey-monverd',
  'omega-3',
  'proteina-vegana',
  'whey-chocolate',
  'vitamina-c',
  'creatina-creapure',
  'colageno',
  'magnesio',
  'whey-vainilla',
  'omega-3-limon',
  'vitamina-d',
  'bcaa',
  'whey-fresa',
];

function handleOf(index: number): string {
  return index < HANDLES.length ? HANDLES[index] : `extra-${index}`;
}

/** The handles of the even cards of a 30-card listing: 15 products. */
function evenHandles(): string[] {
  return Array.from({ length: 15 }, (_, index) => handleOf(2 * index));
}

/**
 * The listing markup the page renders: every card in catalog order, each with its product handle, and the
 * sort menu in place.
 */
function listingMarkup(prices: readonly number[], pageSize?: string): string {
  const cards = prices
    .map(
      (price, index) =>
        `<div data-listing-card data-index="${index}" data-price="${price}"><article data-handle="${handleOf(index)}"><a href="#p${index}">Producto ${index}</a></article></div>`,
    )
    .join('');
  const options = OPTIONS.map(
    ([value, label]) => `<option value="${value}">${label}</option>`,
  ).join('');
  return `<div data-listing data-page-size="${pageSize ?? '12'}" data-count-one="Mostrando {shown} de {total} producto" data-count-many="Mostrando {shown} de {total} productos">
    <div data-listing-sort-field><select data-listing-sort>${options}</select></div>
    <p data-listing-count>Mostrando ${prices.length} de ${prices.length} productos</p>
    <div data-listing-grid>${cards}</div>
    <div data-listing-empty class="hidden"><p>Ningún producto con esos datos.</p></div>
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

/** A listing with only the grid: no count, sort, pager or empty state. */
function gridOnly(prices: readonly number[]): HTMLElement {
  const cards = prices
    .map(
      (price, index) =>
        `<div data-listing-card data-index="${index}" data-price="${price}"><article data-handle="${handleOf(index)}"></article></div>`,
    )
    .join('');
  document.body.innerHTML = `<div data-listing><div data-listing-grid>${cards}</div></div>`;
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

/** Asks the listing for these products, as the page does: the event carries the list as its detail. */
function setHandles(root: HTMLElement, detail: unknown): void {
  root.dispatchEvent(new CustomEvent(LISTING_HANDLES_EVENT, { detail }));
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

describe('initListing: a list of handles from the page', () => {
  it('has the event name the page dispatches', () => {
    expect(LISTING_HANDLES_EVENT).toBe('listing:set-handles');
  });

  it('lists only the products the handles name, in the order of the handles', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['whey-fresa', 'bcaa', 'whey-gold']);
    expect(domOrder(root)).toEqual([
      14, 13, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(visibleOrder(root)).toEqual([14, 13, 0]);
    expect(countText(root)).toBe('Mostrando 3 de 3 productos');
    expect(isHidden(root, '[data-listing-more]')).toBe(true);
    expect(isHidden(root, '[data-listing-empty]')).toBe(true);
  });

  it('ignores the handles that name no product, and counts a repeated one once', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['nope', 'magnesio', 'magnesio', 'bcaa']);
    expect(visibleOrder(root)).toEqual([9, 13]);
    expect(countText(root)).toBe('Mostrando 2 de 2 productos');
  });

  it('pages the listed products only', () => {
    const root = mountListing(Array.from({ length: 30 }, (_, i) => i + 1));
    initListing(root);
    setHandles(root, evenHandles());
    expect(visibleOrder(root)).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22,
    ]);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    expect(isHidden(root, '[data-listing-more]')).toBe(false);
    clickMore(root);
    expect(visibleOrder(root)).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28,
    ]);
    expect(countText(root)).toBe('Mostrando 15 de 15 productos');
    expect(isHidden(root, '[data-listing-more]')).toBe(true);
  });

  it('starts again from the first page when the handles change', () => {
    const root = mountListing(Array.from({ length: 30 }, (_, i) => i + 1));
    initListing(root);
    clickMore(root);
    expect(visibleOrder(root)).toHaveLength(24);
    setHandles(root, evenHandles());
    expect(visibleOrder(root)).toEqual([
      0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22,
    ]);
  });

  it('sorts the listed products by price, under the handle order for "Más pedidos"', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, [
      'whey-gold',
      'creatina-monohidrato',
      'whey-monverd',
      'omega-3',
    ]);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3]);
    choose(root, 'price-asc');
    expect(visibleOrder(root)).toEqual([1, 3, 2, 0]);
    choose(root, 'price-desc');
    expect(visibleOrder(root)).toEqual([0, 2, 1, 3]);
    choose(root, 'popular');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3]);
  });

  it('keeps the handle order on equal prices, even where it differs from the catalog order', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['omega-3', 'creatina-monohidrato']);
    choose(root, 'price-asc');
    expect(visibleOrder(root)).toEqual([3, 1]);
  });

  it('keeps the sort the reader chose when the handles change', () => {
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-desc');
    setHandles(root, ['whey-gold', 'omega-3']);
    expect(visibleOrder(root)).toEqual([0, 3]);
  });

  it('shows the empty state for an empty list, and hides it when products are listed', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, []);
    expect(visibleOrder(root)).toEqual([]);
    expect(isHidden(root, '[data-listing-empty]')).toBe(false);
    expect(isHidden(root, '[data-listing-more]')).toBe(true);
    setHandles(root, ['bcaa']);
    expect(isHidden(root, '[data-listing-empty]')).toBe(true);
  });

  it('hides the count while the list is empty, and shows it again with products', () => {
    const root = mountListing(PRICES);
    initListing(root);
    expect(isHidden(root, '[data-listing-count]')).toBe(false);
    setHandles(root, []);
    expect(isHidden(root, '[data-listing-count]')).toBe(true);
    expect(countText(root)).toBe('Mostrando 0 de 0 productos');
    setHandles(root, ['bcaa', 'omega-3']);
    expect(isHidden(root, '[data-listing-count]')).toBe(false);
    expect(countText(root)).toBe('Mostrando 2 de 2 productos');
  });

  it('counts exactly one product with the singular text, and any other number with the plural', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['bcaa']);
    expect(countText(root)).toBe('Mostrando 1 de 1 producto');
    setHandles(root, ['bcaa', 'omega-3']);
    expect(countText(root)).toBe('Mostrando 2 de 2 productos');
    setHandles(root, null);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
  });

  it('shows the empty state when no handle names a product', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['nope', 'tampoco']);
    expect(visibleOrder(root)).toEqual([]);
    expect(isHidden(root, '[data-listing-empty]')).toBe(false);
  });

  it('shows every product again, from the first page, when the list is null', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['bcaa']);
    setHandles(root, null);
    expect(domOrder(root)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    ]);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    expect(isHidden(root, '[data-listing-empty]')).toBe(true);
  });

  it('treats a missing detail, or a detail that is not a list, as no list', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['bcaa']);
    root.dispatchEvent(new CustomEvent(LISTING_HANDLES_EVENT));
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    setHandles(root, ['bcaa']);
    setHandles(root, 'bcaa');
    expect(countText(root)).toBe('Mostrando 12 de 15 productos');
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('does not write the handles to the address', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, ['bcaa']);
    expect(window.location.search).toBe('');
  });

  it('never lists a card that has no handle', () => {
    const root = mountListing(PRICES);
    root.querySelector('[data-handle]')!.removeAttribute('data-handle');
    initListing(root);
    setHandles(root, ['whey-gold', 'omega-3']);
    expect(visibleOrder(root)).toEqual([3]);
  });

  it('filters a listing that has only the grid, with no error', () => {
    const root = gridOnly(PRICES);
    expect(errorsOf(() => initListing(root))).toEqual([]);
    expect(errorsOf(() => setHandles(root, ['bcaa', 'whey-gold']))).toEqual([]);
    expect(visibleOrder(root)).toEqual([13, 0]);
  });
});

describe('initListing: the empty text and the count the page gives', () => {
  it('shows an empty count when the page has no count text', () => {
    const root = mountListing(PRICES);
    root.removeAttribute('data-count-one');
    root.removeAttribute('data-count-many');
    initListing(root);
    expect(countText(root)).toBe('');
  });

  it('takes the singular text from data-count-one and the plural from data-count-many', () => {
    const root = mountListing(PRICES);
    root.setAttribute('data-count-one', '{total} sola');
    root.setAttribute('data-count-many', '{shown}/{total} juntas');
    initListing(root);
    expect(countText(root)).toBe('12/15 juntas');
    setHandles(root, ['bcaa']);
    expect(countText(root)).toBe('1 sola');
  });

  it('leaves the text of the empty state as the page wrote it', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, []);
    expect(root.querySelector('[data-listing-empty] p')!.textContent).toBe(
      'Ningún producto con esos datos.',
    );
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
    const root = mountListing(PRICES);
    initListing(root, { location: window.location, history });
    choose(root, 'price-asc');
    expect(replaceState).toHaveBeenLastCalledWith(null, '', expect.any(URL));
    expect(new URL(String(replaceState.mock.lastCall?.[2])).search).toBe(
      '?orden=price-asc',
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

describe('initListing: the count it reports and the sort menu', () => {
  /** The counts the root reports, from the listener added before the listing is wired. */
  function countsOf(root: HTMLElement): ListingCount[] {
    const seen: ListingCount[] = [];
    root.addEventListener(LISTING_COUNT_EVENT, (event) => {
      seen.push((event as CustomEvent<ListingCount>).detail);
    });
    return seen;
  }

  it('reports what it shows at the first render, with the first page', () => {
    const root = mountListing(PRICES);
    const seen = countsOf(root);
    initListing(root);
    expect(seen).toEqual([{ shown: 12, total: 15 }]);
  });

  it('reports the listed products after a list of handles, and again after "Ver más productos"', () => {
    const root = mountListing(PRICES, '2');
    initListing(root);
    const seen = countsOf(root);
    setHandles(root, [
      'bcaa',
      'whey-gold',
      'omega-3',
      'creatina-monohidrato',
      'colageno',
    ]);
    expect(seen).toEqual([{ shown: 2, total: 5 }]);
    clickMore(root);
    expect(seen).toEqual([
      { shown: 2, total: 5 },
      { shown: 4, total: 5 },
    ]);
  });

  it('reports nothing shown and nothing listed for a list of no product', () => {
    const root = mountListing(PRICES);
    initListing(root);
    const seen = countsOf(root);
    setHandles(root, []);
    expect(seen).toEqual([{ shown: 0, total: 0 }]);
  });

  it('hides the sort menu when no product is listed, and shows it again with a listed product', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, []);
    expect(isHidden(root, '[data-listing-sort-field]')).toBe(true);
    setHandles(root, ['bcaa']);
    expect(isHidden(root, '[data-listing-sort-field]')).toBe(false);
  });

  it('keeps the sort menu when the list is given back as every product', () => {
    const root = mountListing(PRICES);
    initListing(root);
    setHandles(root, []);
    setHandles(root, null);
    expect(isHidden(root, '[data-listing-sort-field]')).toBe(false);
  });

  it('reports the count without a count line in the markup, and with no error', () => {
    const root = mountListing(PRICES);
    root.querySelector('[data-listing-count]')!.remove();
    const seen = countsOf(root);
    expect(errorsOf(() => initListing(root))).toEqual([]);
    expect(errorsOf(() => setHandles(root, ['bcaa']))).toEqual([]);
    expect(seen).toEqual([
      { shown: 12, total: 15 },
      { shown: 1, total: 1 },
    ]);
  });
});

describe('initListing: the moves of "Ver más" and the sort', () => {
  interface Played {
    readonly target: Element;
    readonly frames: Keyframe[];
    readonly timing: KeyframeAnimationOptions;
  }

  /** A motion that records each move, with the reduced-motion setting the test gives it. */
  function recordingMotion(reduced = false): {
    motion: ListingMotion;
    played: Played[];
  } {
    const played: Played[] = [];
    return {
      played,
      motion: {
        reduced: () => reduced,
        play: (target, frames, timing) => {
          played.push({ target, frames, timing });
        },
      },
    };
  }

  const GROW_IN = {
    frames: [
      { scale: 'var(--grow-scale)', opacity: 'var(--grow-opacity)' },
      { scale: 1, opacity: 1 },
    ],
    timing: { duration: 400, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  };

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('starts from the size and opacity of the theme', () => {
    const theme = readFileSync(resolve('src/styles/theme.css'), 'utf8');
    expect(theme).toContain('--grow-scale: 0.9;');
    expect(theme).toContain('--grow-opacity: 0.35;');
  });

  it('grows the cards "Ver más" shows in together, and leaves the cards already shown alone', () => {
    const root = mountListing(PRICES);
    const { motion, played } = recordingMotion();
    initListing(root, undefined, motion);
    clickMore(root);
    expect(
      played.map(({ target }) => (target as HTMLElement).dataset.index),
    ).toEqual(['12', '13', '14']);
    expect(played.map(({ frames, timing }) => ({ frames, timing }))).toEqual([
      GROW_IN,
      GROW_IN,
      GROW_IN,
    ]);
  });

  it('grows in every card on screen on a sort, and no card that is hidden', () => {
    const root = mountListing(PRICES);
    const { motion, played } = recordingMotion();
    initListing(root, undefined, motion);
    choose(root, 'price-asc');
    const shown = [
      ...root.querySelectorAll('[data-listing-card]:not(.hidden)'),
    ];
    expect(shown.length).toBeLessThan(PRICES.length);
    expect(new Set(played.map(({ target }) => target))).toEqual(new Set(shown));
    expect(played).toHaveLength(shown.length);
    for (const { frames, timing } of played)
      expect({ frames, timing }).toEqual(GROW_IN);
  });

  it('plays nothing on the first load, or when a search fills the list', () => {
    const root = mountListing(PRICES);
    const { motion, played } = recordingMotion();
    initListing(root, undefined, motion);
    setHandles(root, ['bcaa', 'omega-3']);
    expect(played).toEqual([]);
  });

  it('plays nothing under reduced motion', () => {
    const root = mountListing(PRICES);
    const { motion, played } = recordingMotion(true);
    initListing(root, undefined, motion);
    clickMore(root);
    choose(root, 'price-desc');
    expect(played).toEqual([]);
  });

  it('uses the browser animation by default, and none under reduced motion', () => {
    const animate = vi.spyOn(Element.prototype, 'animate');
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const root = mountListing(PRICES);
    initListing(root);
    choose(root, 'price-asc');
    expect(animate).toHaveBeenCalledWith(GROW_IN.frames, GROW_IN.timing);
    const played = animate.mock.calls.length;
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    choose(root, 'popular');
    expect(animate).toHaveBeenCalledTimes(played);
  });
});

describe('initListing: the ready signal', () => {
  it('marks the root and says so once it is wired, in that order', () => {
    const root = mountListing(PRICES);
    const seen: boolean[] = [];
    root.addEventListener(LISTING_READY_EVENT, () => {
      seen.push(root.hasAttribute(LISTING_READY_ATTRIBUTE));
    });
    expect(root.hasAttribute(LISTING_READY_ATTRIBUTE)).toBe(false);
    initListing(root);
    expect(LISTING_READY_ATTRIBUTE).toBe('data-listing-ready');
    expect(LISTING_READY_EVENT).toBe('listing:ready');
    expect(root.getAttribute(LISTING_READY_ATTRIBUTE)).toBe('');
    expect(seen).toEqual([true]);
  });

  it('is wired to take handles by the time it says so', () => {
    const root = mountListing(PRICES);
    root.addEventListener(LISTING_READY_EVENT, () => {
      setHandles(root, ['bcaa']);
    });
    initListing(root);
    expect(visibleOrder(root)).toEqual([13]);
  });

  it('does not say so for a root with no grid', () => {
    document.body.innerHTML = '<div data-listing></div>';
    const root = document.querySelector<HTMLElement>('[data-listing]')!;
    const heard = vi.fn();
    root.addEventListener(LISTING_READY_EVENT, heard);
    initListing(root);
    expect(heard).not.toHaveBeenCalled();
    expect(root.hasAttribute(LISTING_READY_ATTRIBUTE)).toBe(false);
  });
});

describe('initListing: keeping the place for Back', () => {
  const keeping = (): HTMLElement => {
    const root = mountListing(PRICES, '4');
    root.setAttribute('data-listing-keep-place', '');
    return root;
  };

  it('shows as many products as the history entry says, and keeps what else it holds', () => {
    window.history.replaceState({ other: 1 }, '');
    const first = keeping();
    initListing(first);
    clickMore(first);
    expect(window.history.state).toEqual({ other: 1, listingPages: 2 });

    const back = keeping();
    initListing(back);
    expect(visibleOrder(back)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('starts from the first page without the mark, and writes nothing', () => {
    window.history.replaceState({ listingPages: 3 }, '');
    const root = mountListing(PRICES, '4');
    initListing(root);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3]);
    clickMore(root);
    expect(window.history.state).toEqual({ listingPages: 3 });
  });

  it.each([
    null,
    'x',
    { listingPages: '2' },
    { listingPages: 0 },
    { listingPages: 1.5 },
  ])('starts from the first page for the state %j', (state) => {
    window.history.replaceState(state, '');
    const root = keeping();
    initListing(root);
    expect(visibleOrder(root)).toEqual([0, 1, 2, 3]);
  });
});

describe('initListing: "Ver más" from the keyboard', () => {
  it('moves the focus to the first new product', () => {
    const root = mountListing(PRICES, '4');
    initListing(root);
    clickMore(root);
    expect(document.activeElement?.textContent).toBe('Producto 4');
  });

  it('leaves the focus alone for a pointer click', () => {
    const root = mountListing(PRICES, '4');
    initListing(root);
    root
      .querySelector('[data-listing-more] button')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(document.activeElement).toBe(document.body);
  });
});
