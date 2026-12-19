// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  prepareSearch,
  type SearchableEntry,
  type SearchEntry,
} from '../catalog/search';
import {
  initListing,
  LISTING_HANDLES_EVENT,
  LISTING_READY_EVENT,
} from './listing';
import {
  emptyMessage,
  emptyParts,
  initSearchResults,
  parseResultsCopy,
  pendingRemainingMs,
  rankedHandles,
  resultsView,
  SEARCH_PENDING_ATTRIBUTE,
  SEARCH_PENDING_SCRIPT,
  SEARCH_PENDING_TIMEOUT_MS,
  SEARCH_STARTED_ATTRIBUTE,
  type SearchResultsCopy,
  sortOptionTexts,
  summaryText,
} from './search-results';

const makeCopy = (): SearchResultsCopy => ({
  allLabel: 'Todos los productos',
  resultCount: {
    one: '{n} resultado para «{q}»',
    many: '{n} resultados para «{q}»',
  },
  shownLabel: 'mostrando {shown}',
  emptyText:
    'No encontramos resultados para «{q}». Prueba con otra palabra o mira {link}.',
  emptyLinkLabel: 'toda la tienda',
  minCharsHint: 'Escribe al menos {min} letras.',
  loadErrorText: 'No pudimos cargar la búsqueda.',
  relevanceLabel: 'Relevancia',
});

const makeEntry = (
  handle: string,
  title: string,
  over: Partial<SearchEntry> = {},
): SearchEntry => ({
  handle,
  title,
  brand: null,
  categories: [],
  tags: [],
  price: '$10.00',
  priceIsFrom: false,
  url: `/producto/${handle}/`,
  image: null,
  ...over,
});

/** The catalog, in catalog order. "Whey Gold" is the best match for "whey"; the tag match comes last. */
const ENTRIES: SearchEntry[] = [
  makeEntry('creatina', 'Creatina Monohidrato', { tags: ['whey'] }),
  makeEntry('omega-3', 'Omega 3'),
  makeEntry('whey-gold', 'Whey Gold'),
  makeEntry('bcaa', 'BCAA', { brand: 'Whey Labs' }),
  makeEntry('whey-vegano', 'Proteína Whey Vegana'),
];

const index = (): SearchableEntry[] => prepareSearch(ENTRIES);

describe('resultsView', () => {
  it.each([
    ['', { kind: 'all' }],
    ['?', { kind: 'all' }],
    ['?q=', { kind: 'all' }],
    ['?q=%20%20', { kind: 'all' }],
    ['?orden=price-asc', { kind: 'all' }],
    ['?q=w', { kind: 'hint' }],
    ['?q=%20w%20', { kind: 'hint' }],
    ['?q=%26%26', { kind: 'hint' }],
    ['?q=%3F', { kind: 'hint' }],
    ['?q=ab', { kind: 'query', query: 'ab' }],
    ['?q=vitamina', { kind: 'query', query: 'vitamina' }],
    ['?q=%20whey%20gold%20', { kind: 'query', query: 'whey gold' }],
    ['?orden=price-desc&q=prote%C3%ADna', { kind: 'query', query: 'proteína' }],
    ['?q=%3Cscript%3E', { kind: 'query', query: '<script>' }],
  ])('reads %j as %j', (search, view) => {
    expect(resultsView(search)).toEqual(view);
  });
});

describe('rankedHandles', () => {
  it('lists every match, best first, with no limit', () => {
    expect(rankedHandles(index(), 'whey')).toEqual([
      'whey-gold',
      'whey-vegano',
      'bcaa',
      'creatina',
    ]);
  });

  it('lists more matches than the panel shows', () => {
    const many = Array.from({ length: 20 }, (_, position) =>
      makeEntry(`whey-${position}`, `Whey ${position}`),
    );
    expect(rankedHandles(prepareSearch(many), 'whey')).toHaveLength(20);
  });

  it('lists nothing for a text no product matches, and for an empty index', () => {
    expect(rankedHandles(index(), 'xyz')).toEqual([]);
    expect(rankedHandles([], 'whey')).toEqual([]);
  });
});

describe('summaryText', () => {
  it('says "all products" with no text when every product is on screen', () => {
    expect(
      summaryText({ kind: 'all' }, { shown: 108, total: 108 }, makeCopy()),
    ).toBe('Todos los productos');
  });

  it('still says "all products" when the listing has no product', () => {
    expect(
      summaryText({ kind: 'all' }, { shown: 0, total: 0 }, makeCopy()),
    ).toBe('Todos los productos');
  });

  it('adds what is on screen to "all products" while some are not', () => {
    expect(
      summaryText({ kind: 'all' }, { shown: 12, total: 108 }, makeCopy()),
    ).toBe('Todos los productos · mostrando 12');
  });

  it('gives the reminder with the fewest letters when the text is too short, whatever is shown', () => {
    expect(
      summaryText({ kind: 'hint' }, { shown: 12, total: 108 }, makeCopy()),
    ).toBe('Escribe al menos 2 letras.');
  });

  it('counts one result with the singular and any other number with the plural', () => {
    const view = { kind: 'query', query: 'whey' } as const;
    expect(summaryText(view, { shown: 1, total: 1 }, makeCopy())).toBe(
      '1 resultado para «whey»',
    );
    expect(summaryText(view, { shown: 2, total: 2 }, makeCopy())).toBe(
      '2 resultados para «whey»',
    );
    expect(summaryText(view, { shown: 51, total: 51 }, makeCopy())).toBe(
      '51 resultados para «whey»',
    );
  });

  it('gives the count and what is on screen in one line while some results are not shown', () => {
    expect(
      summaryText(
        { kind: 'query', query: 'vitamina' },
        { shown: 12, total: 51 },
        makeCopy(),
      ),
    ).toBe('51 resultados para «vitamina» · mostrando 12');
  });

  it('says nothing for a text that matched nothing', () => {
    expect(
      summaryText(
        { kind: 'query', query: 'xyz' },
        { shown: 0, total: 0 },
        makeCopy(),
      ),
    ).toBe('');
  });

  it('puts the text in the line as it is, never reading it as a placeholder', () => {
    const view = { kind: 'query', query: '{n} $& <b>' } as const;
    expect(summaryText(view, { shown: 3, total: 3 }, makeCopy())).toBe(
      '3 resultados para «{n} $& <b>»',
    );
  });
});

describe('emptyParts and emptyMessage', () => {
  it('cuts the message at the link, with the text searched on both sides', () => {
    expect(emptyParts({ kind: 'query', query: 'xyz' }, makeCopy())).toEqual({
      before:
        'No encontramos resultados para «xyz». Prueba con otra palabra o mira ',
      after: '.',
    });
  });

  it('gives the message as one text, with the words of the link in its place', () => {
    expect(emptyMessage({ kind: 'query', query: 'xyz' }, makeCopy())).toBe(
      'No encontramos resultados para «xyz». Prueba con otra palabra o mira toda la tienda.',
    );
  });

  it('never reads the text searched as the link or as a placeholder', () => {
    expect(
      emptyParts({ kind: 'query', query: '{link} {q}' }, makeCopy()),
    ).toEqual({
      before:
        'No encontramos resultados para «{link} {q}». Prueba con otra palabra o mira ',
      after: '.',
    });
  });

  it('puts the text searched on both sides of the link', () => {
    const copy = {
      ...makeCopy(),
      emptyText: 'Nada para «{q}», mira {link} de «{q}».',
    };
    expect(emptyParts({ kind: 'query', query: 'xyz' }, copy)).toEqual({
      before: 'Nada para «xyz», mira ',
      after: ' de «xyz».',
    });
  });

  it('gives the whole message before the link when the message has no link', () => {
    const copy = { ...makeCopy(), emptyText: 'Sin resultados para «{q}».' };
    expect(emptyParts({ kind: 'query', query: 'xyz' }, copy)).toEqual({
      before: 'Sin resultados para «xyz».',
      after: '',
    });
  });

  it.each([{ kind: 'all' }, { kind: 'hint' }] as const)(
    'is empty for the view %j',
    (view) => {
      expect(emptyParts(view, makeCopy())).toEqual({ before: '', after: '' });
      expect(emptyMessage(view, makeCopy())).toBe('');
    },
  );
});

describe('sortOptionTexts', () => {
  const options = [
    { value: 'popular', label: 'Más pedidos' },
    { value: 'price-asc', label: 'Precio: menor a mayor' },
    { value: 'price-desc', label: 'Precio: mayor a menor' },
  ];

  it('offers the relevance first while a text is searched, and the price sorts as they were', () => {
    expect(
      sortOptionTexts(options, { kind: 'query', query: 'whey' }, 'Relevancia'),
    ).toEqual([
      { value: 'popular', label: 'Relevancia' },
      { value: 'price-asc', label: 'Precio: menor a mayor' },
      { value: 'price-desc', label: 'Precio: mayor a menor' },
    ]);
  });

  it.each([{ kind: 'all' }, { kind: 'hint' }] as const)(
    'keeps the menu as it is for the view %j',
    (view) => {
      expect(sortOptionTexts(options, view, 'Relevancia')).toEqual(options);
    },
  );

  it('gives back new objects and leaves the options it was given alone', () => {
    const given = options.map((option) => ({ ...option }));
    const texts = sortOptionTexts(
      given,
      { kind: 'query', query: 'whey' },
      'Relevancia',
    );
    expect(given).toEqual(options);
    expect(texts[1]).not.toBe(given[1]);
  });
});

describe('parseResultsCopy', () => {
  it('reads the copy of the page', () => {
    expect(parseResultsCopy(JSON.stringify(makeCopy()))).toEqual(makeCopy());
  });

  it.each([
    ['nothing', undefined],
    ['text that is not JSON', 'not json'],
    ['null', 'null'],
    ['a list', '[]'],
    ['no count', JSON.stringify({ ...makeCopy(), resultCount: undefined })],
    [
      'a count that is a list',
      JSON.stringify({ ...makeCopy(), resultCount: [] }),
    ],
    [
      'a count that is text',
      JSON.stringify({ ...makeCopy(), resultCount: 'x' }),
    ],
    [
      'no singular',
      JSON.stringify({ ...makeCopy(), resultCount: { many: 'x' } }),
    ],
    ['no plural', JSON.stringify({ ...makeCopy(), resultCount: { one: 'x' } })],
    ['a number for allLabel', JSON.stringify({ ...makeCopy(), allLabel: 1 })],
    ['a number for emptyText', JSON.stringify({ ...makeCopy(), emptyText: 1 })],
    ['no shownLabel', JSON.stringify({ ...makeCopy(), shownLabel: undefined })],
    [
      'a number for shownLabel',
      JSON.stringify({ ...makeCopy(), shownLabel: 1 }),
    ],
    [
      'no emptyLinkLabel',
      JSON.stringify({ ...makeCopy(), emptyLinkLabel: undefined }),
    ],
    [
      'a number for emptyLinkLabel',
      JSON.stringify({ ...makeCopy(), emptyLinkLabel: 1 }),
    ],
    [
      'a number for loadErrorText',
      JSON.stringify({ ...makeCopy(), loadErrorText: 1 }),
    ],
    [
      'a number for minCharsHint',
      JSON.stringify({ ...makeCopy(), minCharsHint: 1 }),
    ],
    [
      'a number for relevanceLabel',
      JSON.stringify({ ...makeCopy(), relevanceLabel: 1 }),
    ],
    [
      'a number in one',
      JSON.stringify({ ...makeCopy(), resultCount: { one: 1, many: 'x' } }),
    ],
    [
      'a number in many',
      JSON.stringify({ ...makeCopy(), resultCount: { one: 'x', many: 1 } }),
    ],
  ])('refuses %s', (_name, raw) => {
    expect(parseResultsCopy(raw)).toBeNull();
  });
});

describe('pendingRemainingMs', () => {
  it.each([
    ['1000', 1000, 3000],
    ['1000', 1001, 2999],
    ['1000', 2500, 1500],
    ['1000', 3999, 1],
    ['1000', 4000, 0],
    ['1000', 4001, 0],
    ['1000', 90000, 0],
    ['1000', 999, 3000],
    ['5000', 1000, 3000],
  ])(
    'started at %s, now %i: %i ms are left of 3000',
    (startedAt, now, expected) => {
      expect(pendingRemainingMs(startedAt, now, 3000)).toBe(expected);
    },
  );

  it('counts against the time it is given', () => {
    expect(pendingRemainingMs('100', 600, 1500)).toBe(1000);
  });

  it.each([
    null,
    '',
    ' ',
    'abc',
    '12abc',
    'abc12',
    '-5',
    '1.5',
    '1e3',
    ' 1000',
    '1000 ',
    '12345678901234567',
  ])('gives the whole time for the value %j', (startedAt) => {
    expect(pendingRemainingMs(startedAt, 1000, 3000)).toBe(3000);
  });

  it('accepts the longest value it takes', () => {
    expect(pendingRemainingMs('1234567890123456', 1234567890123457, 3000)).toBe(
      2999,
    );
  });
});

describe('the head script', () => {
  interface Page {
    attributes: Map<string, string>;
    timers: { run: () => void; delay: number }[];
  }

  /** Runs the head script against a fake page at the given address, and reports what it left behind. */
  function runScript(search: string, throwOnTimer = false): Page {
    const page: Page = { attributes: new Map(), timers: [] };
    const documentStub = {
      documentElement: {
        setAttribute: (name: string, value: string) =>
          page.attributes.set(name, value),
        removeAttribute: (name: string) => page.attributes.delete(name),
      },
    };
    const setTimeoutStub = (run: () => void, delay: number): void => {
      if (throwOnTimer) throw new Error('no timers');
      page.timers.push({ run, delay });
    };
    new Function(
      'location',
      'document',
      'setTimeout',
      'Date',
      SEARCH_PENDING_SCRIPT,
    )({ search }, documentStub, setTimeoutStub, { now: () => 1700000000123 });
    return page;
  }

  it('marks the page pending while the results of a text are on their way', () => {
    const page = runScript('?q=vitamina');
    expect(SEARCH_PENDING_ATTRIBUTE).toBe('data-search-pending');
    expect(SEARCH_STARTED_ATTRIBUTE).toBe('data-search-started');
    expect([...page.attributes]).toEqual([
      ['data-search-pending', ''],
      ['data-search-started', '1700000000123'],
    ]);
  });

  it('lifts the mark by itself after three seconds, so the page is never left blank', () => {
    const page = runScript('?q=vitamina');
    expect(SEARCH_PENDING_TIMEOUT_MS).toBe(3000);
    expect(page.timers.map((timer) => timer.delay)).toEqual([3000]);
    page.timers[0]?.run();
    expect([...page.attributes]).toEqual([
      ['data-search-started', '1700000000123'],
    ]);
  });

  it('marks a text that is too short too, because the page script lifts it at once', () => {
    expect(runScript('?q=w').attributes.get('data-search-pending')).toBe('');
  });

  it.each(['', '?q=', '?q=%20%20', '?orden=price-asc', '?Q=vitamina'])(
    'leaves the page alone for the address %j',
    (search) => {
      const page = runScript(search);
      expect(page.attributes.size).toBe(0);
      expect(page.timers).toEqual([]);
    },
  );

  it('leaves the mark off when it fails', () => {
    expect(() => runScript('?q=vitamina', true)).not.toThrow();
  });
});

/**
 * The markup of the page: the search box field, and a listing of five products whose sort row holds the
 * summary line, as the results page has it. The empty state holds the message with its link.
 */
function mountPage(copy: string | null = JSON.stringify(makeCopy())): {
  page: HTMLElement;
  listing: HTMLElement;
} {
  const cards = ENTRIES.map(
    (entry, position) =>
      `<div data-listing-card data-index="${position}" data-price="${10 + position}"><article data-handle="${entry.handle}"></article></div>`,
  ).join('');
  document.body.innerHTML = `
  <div data-search-page${copy === null ? '' : ` data-copy='${copy.replaceAll("'", '&#39;')}'`}>
    <input data-search-input value="">
    <div data-listing data-page-size="3" data-count-one="{total} producto" data-count-many="Mostrando {shown} de {total} productos">
      <div class="flex flex-wrap items-center gap-3">
        <p data-search-summary aria-live="polite">Todos los productos</p>
        <div data-listing-sort-field>
          <select data-listing-sort>
            <option value="popular">Más pedidos</option>
            <option value="price-asc">Precio: menor a mayor</option>
            <option value="price-desc">Precio: mayor a menor</option>
          </select>
        </div>
      </div>
      <div data-listing-grid>${cards}</div>
      <div data-listing-empty class="hidden"><div><p data-search-empty-text><a data-search-empty-link href="/tienda/">toda la tienda</a></p></div></div>
      <div data-listing-more class="hidden"><button type="button">más</button></div>
    </div>
  </div>`;
  document.documentElement.setAttribute(SEARCH_PENDING_ATTRIBUTE, '');
  return {
    page: document.querySelector<HTMLElement>('[data-search-page]')!,
    listing: document.querySelector<HTMLElement>('[data-listing]')!,
  };
}

const shownHandles = (listing: HTMLElement): string[] =>
  [...listing.querySelectorAll<HTMLElement>('[data-listing-card]')]
    .filter((card) => !card.classList.contains('hidden'))
    .map(
      (card) =>
        card.querySelector<HTMLElement>('[data-handle]')!.dataset.handle ?? '',
    );

const text = (root: ParentNode, selector: string): string =>
  root.querySelector(selector)!.textContent;

const optionTexts = (listing: HTMLElement): string[] =>
  [...listing.querySelectorAll('option')].map((option) => option.textContent);

const isPending = (): boolean =>
  document.documentElement.hasAttribute(SEARCH_PENDING_ATTRIBUTE);

afterEach(() => {
  window.history.replaceState(null, '', '/');
  document.body.innerHTML = '';
  document.documentElement.removeAttribute(SEARCH_PENDING_ATTRIBUTE);
  document.documentElement.removeAttribute(SEARCH_STARTED_ATTRIBUTE);
  vi.unstubAllGlobals();
});

describe('initSearchResults: a text to search', () => {
  it('shows the matches in the order of the ranking, with their count and the relevance sort', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=whey',
      load: async () => index(),
    });
    expect(shownHandles(listing)).toEqual(['whey-gold', 'whey-vegano', 'bcaa']);
    expect(text(page, '[data-search-summary]')).toBe(
      '4 resultados para «whey» · mostrando 3',
    );
    expect(
      page.querySelector<HTMLElement>('[data-search-summary]')!.hidden,
    ).toBe(false);
    expect(optionTexts(listing)).toEqual([
      'Relevancia',
      'Precio: menor a mayor',
      'Precio: mayor a menor',
    ]);
    expect(
      page.querySelector<HTMLInputElement>('[data-search-input]')!.value,
    ).toBe('whey');
    expect(isPending()).toBe(false);
  });

  it('keeps the other sorts working on the matches', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=whey',
      load: async () => index(),
    });
    const select = listing.querySelector<HTMLSelectElement>(
      '[data-listing-sort]',
    )!;
    select.value = 'price-desc';
    select.dispatchEvent(new Event('change'));
    expect(shownHandles(listing)).toEqual(['whey-vegano', 'bcaa', 'whey-gold']);
  });

  it('waits for the listing when its script runs later than this one', async () => {
    const { page, listing } = mountPage();
    const done = initSearchResults({
      page,
      search: '?q=whey',
      load: async () => index(),
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(isPending()).toBe(true);
    expect(listing.hasAttribute('data-listing-ready')).toBe(false);
    initListing(listing);
    await done;
    expect(shownHandles(listing)).toEqual(['whey-gold', 'whey-vegano', 'bcaa']);
    expect(isPending()).toBe(false);
  });

  it('waits for the ready event only once, so no listener stays on the listing', async () => {
    const { page, listing } = mountPage();
    const addListener = vi.spyOn(listing, 'addEventListener');
    const done = initSearchResults({
      page,
      search: '?q=whey',
      load: async () => index(),
    });
    await Promise.resolve();
    await Promise.resolve();
    initListing(listing);
    await done;
    expect(addListener).toHaveBeenCalledWith(
      LISTING_READY_EVENT,
      expect.any(Function),
      { once: true },
    );
  });

  it('does not wait for the ready event when the listing is already wired', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    const addListener = vi.spyOn(listing, 'addEventListener');
    await initSearchResults({
      page,
      search: '?q=omega',
      load: async () => index(),
    });
    expect(addListener.mock.calls.map(([type]) => type)).not.toContain(
      LISTING_READY_EVENT,
    );
    expect(shownHandles(listing)).toEqual(['omega-3']);
  });

  it('counts one result with the singular text, and no "mostrando" when it is the only one', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=omega',
      load: async () => index(),
    });
    expect(text(page, '[data-search-summary]')).toBe(
      '1 resultado para «omega»',
    );
  });

  it('follows the listing when "Ver más productos" shows more, in the same line', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=whey',
      load: async () => index(),
    });
    expect(text(page, '[data-search-summary]')).toBe(
      '4 resultados para «whey» · mostrando 3',
    );
    listing
      .querySelector<HTMLButtonElement>('[data-listing-more] button')!
      .click();
    expect(text(page, '[data-search-summary]')).toBe(
      '4 resultados para «whey»',
    );
  });

  it('shows the empty state with the text searched and its link, and announces it from the summary line without showing it', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=xyz',
      load: async () => index(),
    });
    expect(shownHandles(listing)).toEqual([]);
    expect(text(page, '[data-search-empty-text]')).toBe(
      'No encontramos resultados para «xyz». Prueba con otra palabra o mira toda la tienda.',
    );
    const link = page.querySelector<HTMLAnchorElement>(
      '[data-search-empty-link]',
    )!;
    expect(link.getAttribute('href')).toBe('/tienda/');
    expect(link.parentElement).toBe(
      page.querySelector('[data-search-empty-text]'),
    );
    expect(
      listing
        .querySelector('[data-listing-empty]')!
        .classList.contains('hidden'),
    ).toBe(false);
    expect(
      listing
        .querySelector('[data-listing-sort-field]')!
        .classList.contains('hidden'),
    ).toBe(true);
    const summary = page.querySelector<HTMLElement>('[data-search-summary]')!;
    expect(summary.textContent).toBe(
      'No encontramos resultados para «xyz». Prueba con otra palabra o mira toda la tienda.',
    );
    expect(summary.hidden).toBe(false);
    expect(summary.classList.contains('sr-only')).toBe(true);
    expect(isPending()).toBe(false);
  });

  it('keeps the text on both sides of the link when the empty line has no link', async () => {
    const { page, listing } = mountPage();
    page.querySelector('[data-search-empty-link]')!.remove();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=xyz',
      load: async () => index(),
    });
    expect(text(page, '[data-search-empty-text]')).toBe(
      'No encontramos resultados para «xyz». Prueba con otra palabra o mira .',
    );
  });

  it('shows the sort menu and the line again when a later search has matches', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=xyz',
      load: async () => index(),
    });
    await initSearchResults({
      page,
      search: '?q=omega',
      load: async () => index(),
    });
    expect(
      listing
        .querySelector('[data-listing-sort-field]')!
        .classList.contains('hidden'),
    ).toBe(false);
  });

  it('shows the summary again, not screen-reader only, when a later search has matches', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=xyz',
      load: async () => index(),
    });
    await initSearchResults({
      page,
      search: '?q=omega',
      load: async () => index(),
    });
    const summary = page.querySelector<HTMLElement>('[data-search-summary]')!;
    expect(summary.classList.contains('sr-only')).toBe(false);
    expect(summary.textContent).toBe('1 resultado para «omega»');
  });

  it.each([
    '<script>alert(1)</script>',
    '&amp; <b>x</b>',
    '(a|b)*[',
    'zz.*',
    '{n} {q}',
  ])(
    'puts the hostile text %j in as text, never as markup or a placeholder',
    async (hostile) => {
      const { page, listing } = mountPage();
      initListing(listing);
      await initSearchResults({
        page,
        search: `?q=${encodeURIComponent(hostile)}`,
        load: async () => index(),
      });
      expect(page.querySelector('script, b')).toBeNull();
      expect(text(page, '[data-search-empty-text]')).toBe(
        `No encontramos resultados para «${hostile.trim()}». Prueba con otra palabra o mira toda la tienda.`,
      );
      expect(
        page.querySelector<HTMLInputElement>('[data-search-input]')!.value,
      ).toBe(hostile);
    },
  );

  it('fills the search field with the text as typed, spaces and all', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=%20whey%20gold',
      load: async () => index(),
    });
    expect(
      page.querySelector<HTMLInputElement>('[data-search-input]')!.value,
    ).toBe(' whey gold');
    expect(shownHandles(listing)).toEqual(['whey-gold']);
  });

  it('asks the index through the load it was given, once', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    const load = vi.fn(async () => index());
    await initSearchResults({ page, search: '?q=whey', load });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('fetches the index of the site by default', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    const fetchFn = vi.fn(async () => ({
      ok: true,
      json: async () => ({ entries: ENTRIES }),
    }));
    vi.stubGlobal('fetch', fetchFn);
    await initSearchResults({ page, search: '?q=omega' });
    expect(fetchFn).toHaveBeenCalledWith('/search-index.json');
    expect(shownHandles(listing)).toEqual(['omega-3']);
  });

  it('reads the address of the page by default', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    window.history.replaceState(null, '', '/buscar/?q=omega');
    try {
      await initSearchResults({ page, load: async () => index() });
      expect(shownHandles(listing)).toEqual(['omega-3']);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('lifts the pending mark of the document it was given', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    const other = document.implementation.createHTMLDocument('otra');
    other.documentElement.setAttribute(SEARCH_PENDING_ATTRIBUTE, '');
    await initSearchResults({
      page,
      search: '?q=omega',
      load: async () => index(),
      doc: other,
    });
    expect(other.documentElement.hasAttribute(SEARCH_PENDING_ATTRIBUTE)).toBe(
      false,
    );
    expect(isPending()).toBe(true);
  });
});

describe('initSearchResults: no text to search', () => {
  it('leaves every product, under the "all" line, and lifts the mark, with no request', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    const load = vi.fn(async () => index());
    await initSearchResults({ page, search: '', load });
    expect(load).not.toHaveBeenCalled();
    expect(shownHandles(listing)).toEqual(['creatina', 'omega-3', 'whey-gold']);
    expect(text(page, '[data-search-summary]')).toBe(
      'Todos los productos · mostrando 3',
    );
    expect(optionTexts(listing)[0]).toBe('Más pedidos');
    expect(
      page.querySelector<HTMLInputElement>('[data-search-input]')!.value,
    ).toBe('');
    expect(isPending()).toBe(false);
  });

  it('says the count once the listing is wired, when its script runs later than this one', async () => {
    const { page, listing } = mountPage();
    await initSearchResults({ page, search: '', load: async () => index() });
    expect(text(page, '[data-search-summary]')).toBe('Todos los productos');
    initListing(listing);
    expect(text(page, '[data-search-summary]')).toBe(
      'Todos los productos · mostrando 3',
    );
  });

  it('leaves the field empty for a text of spaces', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=%20%20',
      load: async () => index(),
    });
    expect(
      page.querySelector<HTMLInputElement>('[data-search-input]')!.value,
    ).toBe('');
  });

  it('gives the reminder for a text that is too short, fills the field and keeps every product', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    const load = vi.fn(async () => index());
    await initSearchResults({ page, search: '?q=w', load });
    expect(load).not.toHaveBeenCalled();
    expect(text(page, '[data-search-summary]')).toBe(
      'Escribe al menos 2 letras.',
    );
    expect(
      page.querySelector<HTMLInputElement>('[data-search-input]')!.value,
    ).toBe('w');
    expect(shownHandles(listing)).toEqual(['creatina', 'omega-3', 'whey-gold']);
    expect(optionTexts(listing)[0]).toBe('Más pedidos');
    expect(isPending()).toBe(false);
  });

  it('keeps the "all" line when the listing has no product to show', async () => {
    const { page, listing } = mountPage();
    listing.querySelector('[data-listing-grid]')!.replaceChildren();
    initListing(listing);
    await initSearchResults({ page, search: '', load: async () => index() });
    const summary = page.querySelector<HTMLElement>('[data-search-summary]')!;
    expect(summary.textContent).toBe('Todos los productos');
    expect(summary.hidden).toBe(false);
    expect(summary.classList.contains('sr-only')).toBe(false);
  });

  it('hides the line when there is no text to show', async () => {
    const { page, listing } = mountPage(
      JSON.stringify({ ...makeCopy(), allLabel: '' }),
    );
    listing.querySelector('[data-listing-grid]')!.replaceChildren();
    initListing(listing);
    await initSearchResults({ page, search: '', load: async () => index() });
    const summary = page.querySelector<HTMLElement>('[data-search-summary]')!;
    expect(summary.textContent).toBe('');
    expect(summary.hidden).toBe(true);
  });

  it('sends no handles to a listing that is not wired yet', async () => {
    const { page, listing } = mountPage();
    const received = vi.fn();
    listing.addEventListener(LISTING_HANDLES_EVENT, received);
    await initSearchResults({ page, search: '', load: async () => index() });
    expect(received).not.toHaveBeenCalled();
  });

  it('still writes the "all" line when the page has no listing', async () => {
    const { page, listing } = mountPage();
    const summary = page.querySelector<HTMLElement>('[data-search-summary]')!;
    summary.textContent = 'Cargando';
    page.prepend(summary);
    listing.remove();
    await initSearchResults({ page, search: '', load: async () => index() });
    expect(summary.textContent).toBe('Todos los productos');
  });
});

describe('initSearchResults: when something is missing', () => {
  it('keeps every product, the old sort names and the "all" state when the index cannot be loaded', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=whey',
      load: async () => null,
    });
    expect(shownHandles(listing)).toEqual(['creatina', 'omega-3', 'whey-gold']);
    expect(optionTexts(listing)[0]).toBe('Más pedidos');
    const summary = page.querySelector<HTMLElement>('[data-search-summary]')!;
    expect(summary.textContent).toBe('No pudimos cargar la búsqueda.');
    expect(summary.hidden).toBe(false);
    expect(summary.classList.contains('sr-only')).toBe(false);
    expect(
      page.querySelector<HTMLInputElement>('[data-search-input]')!.value,
    ).toBe('whey');
    expect(isPending()).toBe(false);
  });

  it('takes the screen-reader mark off the line when the index fails after a search with no match', async () => {
    const { page, listing } = mountPage();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=xyz',
      load: async () => index(),
    });
    const summary = page.querySelector<HTMLElement>('[data-search-summary]')!;
    expect(summary.classList.contains('sr-only')).toBe(true);
    await initSearchResults({
      page,
      search: '?q=whey',
      load: async () => null,
    });
    expect(summary.textContent).toBe('No pudimos cargar la búsqueda.');
    expect(summary.hidden).toBe(false);
    expect(summary.classList.contains('sr-only')).toBe(false);
  });

  describe('when the index does not arrive in time', () => {
    it('lists every product with the load error line, and drops a ranking that arrives later', async () => {
      vi.useFakeTimers();
      try {
        const { page, listing } = mountPage();
        initListing(listing);
        let arrive: (entries: SearchableEntry[]) => void = () => {};
        const slow = new Promise<SearchableEntry[]>((resolve) => {
          arrive = resolve;
        });
        const done = initSearchResults({
          page,
          search: '?q=whey',
          load: () => slow,
          timeoutMs: 1500,
        });
        await vi.advanceTimersByTimeAsync(1499);
        expect(isPending()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        await done;
        expect(isPending()).toBe(false);
        const summary = page.querySelector<HTMLElement>(
          '[data-search-summary]',
        )!;
        expect(summary.textContent).toBe('No pudimos cargar la búsqueda.');
        expect(shownHandles(listing)).toEqual([
          'creatina',
          'omega-3',
          'whey-gold',
        ]);
        arrive(index());
        await vi.advanceTimersByTimeAsync(10);
        expect(shownHandles(listing)).toEqual([
          'creatina',
          'omega-3',
          'whey-gold',
        ]);
        expect(summary.textContent).toBe('No pudimos cargar la búsqueda.');
        expect(optionTexts(listing)[0]).toBe('Más pedidos');
      } finally {
        vi.useRealTimers();
      }
    });

    it('gives the load error at once when the index fails, even before the listing is wired', async () => {
      vi.useFakeTimers();
      try {
        const { page } = mountPage();
        const done = initSearchResults({
          page,
          search: '?q=whey',
          load: async () => null,
          timeoutMs: 10_000,
        });
        await vi.advanceTimersByTimeAsync(1);
        expect(isPending()).toBe(false);
        expect(text(page, '[data-search-summary]')).toBe(
          'No pudimos cargar la búsqueda.',
        );
        await done;
      } finally {
        vi.useRealTimers();
      }
    });

    it('applies a ranking that arrives before the time is up, and stops the timer', async () => {
      vi.useFakeTimers();
      try {
        const { page, listing } = mountPage();
        initListing(listing);
        await initSearchResults({
          page,
          search: '?q=omega',
          load: async () => index(),
          timeoutMs: 1500,
        });
        expect(shownHandles(listing)).toEqual(['omega-3']);
        expect(vi.getTimerCount()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('waits only for what is left of the head script time', async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(10_000);
        const { page, listing } = mountPage();
        document.documentElement.setAttribute(
          SEARCH_STARTED_ATTRIBUTE,
          '10000',
        );
        initListing(listing);
        vi.setSystemTime(12_500);
        const done = initSearchResults({
          page,
          search: '?q=whey',
          load: () => new Promise<SearchableEntry[]>(() => {}),
        });
        await vi.advanceTimersByTimeAsync(499);
        expect(isPending()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        await done;
        expect(isPending()).toBe(false);
        expect(text(page, '[data-search-summary]')).toBe(
          'No pudimos cargar la búsqueda.',
        );
      } finally {
        vi.useRealTimers();
      }
    });

    it('applies a ranking that arrives inside what is left of the time', async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(10_000);
        const { page, listing } = mountPage();
        document.documentElement.setAttribute(
          SEARCH_STARTED_ATTRIBUTE,
          '10000',
        );
        initListing(listing);
        vi.setSystemTime(12_500);
        await initSearchResults({
          page,
          search: '?q=omega',
          load: async () => index(),
        });
        expect(shownHandles(listing)).toEqual(['omega-3']);
        expect(isPending()).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it('drops a ranking that arrives after the head script lifted the mark, even a moment before its own timer', async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(10_000);
        const { page, listing } = mountPage();
        document.documentElement.setAttribute(
          SEARCH_STARTED_ATTRIBUTE,
          '10000',
        );
        initListing(listing);
        vi.setSystemTime(12_000);
        let arrive: (entries: SearchableEntry[]) => void = () => {};
        const done = initSearchResults({
          page,
          search: '?q=omega',
          load: () =>
            new Promise<SearchableEntry[]>((resolve) => {
              arrive = resolve;
            }),
        });
        await vi.advanceTimersByTimeAsync(999);
        document.documentElement.removeAttribute(SEARCH_PENDING_ATTRIBUTE);
        arrive(index());
        await done;
        expect(shownHandles(listing)).toEqual([
          'creatina',
          'omega-3',
          'whey-gold',
        ]);
        expect(text(page, '[data-search-summary]')).toBe(
          'No pudimos cargar la búsqueda.',
        );
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps a ranking when the mark is gone but the head script never recorded a start', async () => {
      const { page, listing } = mountPage();
      initListing(listing);
      document.documentElement.removeAttribute(SEARCH_PENDING_ATTRIBUTE);
      await initSearchResults({
        page,
        search: '?q=omega',
        load: async () => index(),
      });
      expect(shownHandles(listing)).toEqual(['omega-3']);
    });

    it('falls back at once, without loading, when the time is already up', async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(10_000);
        const { page, listing } = mountPage();
        document.documentElement.setAttribute(
          SEARCH_STARTED_ATTRIBUTE,
          '10000',
        );
        initListing(listing);
        vi.setSystemTime(13_000);
        const load = vi.fn(async () => index());
        await initSearchResults({ page, search: '?q=omega', load });
        expect(load).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
        expect(isPending()).toBe(false);
        expect(text(page, '[data-search-summary]')).toBe(
          'No pudimos cargar la búsqueda.',
        );
        expect(shownHandles(listing)).toEqual([
          'creatina',
          'omega-3',
          'whey-gold',
        ]);
      } finally {
        vi.useRealTimers();
      }
    });

    it('takes the time now from the injected clock', async () => {
      vi.useFakeTimers();
      try {
        const { page, listing } = mountPage();
        document.documentElement.setAttribute(SEARCH_STARTED_ATTRIBUTE, '1000');
        initListing(listing);
        const done = initSearchResults({
          page,
          search: '?q=whey',
          load: () => new Promise<SearchableEntry[]>(() => {}),
          now: () => 3500,
        });
        await vi.advanceTimersByTimeAsync(499);
        expect(isPending()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        await done;
        expect(isPending()).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it('waits the whole time when the mark has no start time', async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(50_000);
        const { page, listing } = mountPage();
        initListing(listing);
        const done = initSearchResults({
          page,
          search: '?q=whey',
          load: () => new Promise<SearchableEntry[]>(() => {}),
          timeoutMs: 1500,
        });
        await vi.advanceTimersByTimeAsync(1499);
        expect(isPending()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        await done;
        expect(isPending()).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it('waits three seconds by default', async () => {
      vi.useFakeTimers();
      try {
        const { page, listing } = mountPage();
        initListing(listing);
        const done = initSearchResults({
          page,
          search: '?q=whey',
          load: () => new Promise<SearchableEntry[]>(() => {}),
        });
        await vi.advanceTimersByTimeAsync(2999);
        expect(isPending()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        await done;
        expect(isPending()).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it('gives up when the listing never gets wired', async () => {
      vi.useFakeTimers();
      try {
        const { page } = mountPage();
        const done = initSearchResults({
          page,
          search: '?q=whey',
          load: async () => index(),
          timeoutMs: 1000,
        });
        await vi.advanceTimersByTimeAsync(1000);
        await done;
        expect(text(page, '[data-search-summary]')).toBe(
          'No pudimos cargar la búsqueda.',
        );
        expect(isPending()).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('lifts the mark and does nothing else when the copy is missing', async () => {
    const { page, listing } = mountPage(null);
    initListing(listing);
    const load = vi.fn(async () => index());
    await initSearchResults({ page, search: '?q=whey', load });
    expect(load).not.toHaveBeenCalled();
    expect(text(page, '[data-search-summary]')).toBe('Todos los productos');
    expect(isPending()).toBe(false);
  });

  it('lifts the mark when the page has no listing', async () => {
    const { page, listing } = mountPage();
    listing.remove();
    await initSearchResults({
      page,
      search: '?q=whey',
      load: async () => index(),
    });
    expect(isPending()).toBe(false);
  });

  it('works on a page with no search field, no summary, no sort menu and no empty line', async () => {
    const { page, listing } = mountPage();
    page.querySelector('[data-search-input]')!.remove();
    page.querySelector('[data-search-summary]')!.remove();
    listing.querySelector('[data-listing-sort]')!.remove();
    listing.querySelector('[data-listing-empty]')!.remove();
    initListing(listing);
    await initSearchResults({
      page,
      search: '?q=whey',
      load: async () => index(),
    });
    expect(shownHandles(listing)).toEqual(['whey-gold', 'whey-vegano', 'bcaa']);
    expect(isPending()).toBe(false);
  });
});
