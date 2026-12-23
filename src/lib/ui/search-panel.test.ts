// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  prepareSearch,
  SEARCH_MAX_RESULTS,
  type SearchEntry,
} from '../catalog/search';
import type { Settings } from '../settings/schema';
import {
  ANNOUNCE_DELAY_MS,
  announcement,
  buildOption,
  createIndexLoader,
  createSearchReporter,
  emptyMessage,
  enterTarget,
  escapeAction,
  hasMoreResults,
  initSearchPanel,
  isOutside,
  isSearchEntry,
  minCharsMessage,
  nextActiveIndex,
  optionId,
  type PanelView,
  panelCopy,
  panelView,
  parseCopy,
  parseIndex,
  resultCountText,
  SEARCH_REPORT_DELAY_MS,
  type SearchPanel,
  type SearchPanelCopy,
  searchPageUrl,
  showsChips,
  viewAllText,
} from './search-panel';

const makeCopy = (over: Partial<SearchPanelCopy> = {}): SearchPanelCopy => ({
  openLabel: 'Abrir',
  closeLabel: 'Cerrar',
  emptyText: 'Nada para «{q}».',
  resultCount: { one: '{n} resultado', many: '{n} resultados' },
  viewAllLabel: 'Ver todos ({n})',
  minCharsHint: 'Escribe {min} letras',
  fromLabel: 'Desde',
  ...over,
});

const makeEntry = (
  title: string,
  over: Partial<SearchEntry> = {},
): SearchEntry => ({
  handle: title.toLowerCase().replace(/ /g, '-'),
  title,
  brand: null,
  categories: [],
  tags: [],
  price: '$10.00',
  priceIsFrom: false,
  url: `/producto/${title.toLowerCase().replace(/ /g, '-')}/`,
  image: null,
  ...over,
});

/** Nine products that match "whey", numbered in catalog order. */
const wheys = (count = 9): SearchEntry[] =>
  Array.from({ length: count }, (_, i) => makeEntry(`Whey ${i + 1}`));

describe('panelCopy', () => {
  it('takes the labels from the search settings and the "from" word from the card', () => {
    const search: Settings<'search'> = {
      kind: 'search',
      openLabel: 'o',
      closeLabel: 'c',
      inputLabel: 'i',
      placeholder: 'p',
      escHint: 'e',
      clearLabel: 'cl',
      resultsLabel: 'r',
      popularLabel: 'pl',
      categoriesLabel: 'cat',
      popular: ['x'],
      emptyText: 'em {q}',
      resultCount: { one: '1 {n}', many: 'm {n}' },
      viewAllBaseLabel: 'va',
      viewAllLabel: 'va {n}',
      minCharsHint: 'mc {min}',
    };
    expect(panelCopy(search, 'Desde')).toEqual({
      openLabel: 'o',
      closeLabel: 'c',
      emptyText: 'em {q}',
      resultCount: { one: '1 {n}', many: 'm {n}' },
      viewAllLabel: 'va {n}',
      minCharsHint: 'mc {min}',
      fromLabel: 'Desde',
    });
  });
});

describe('parseCopy', () => {
  it('reads the copy back from its JSON', () => {
    const copy = makeCopy();
    expect(parseCopy(JSON.stringify(copy))).toEqual(copy);
  });

  it.each([
    ['undefined', undefined],
    ['empty text', ''],
    ['not JSON', '{'],
    ['null', 'null'],
    ['an array', '[]'],
    ['a string', '"x"'],
    [
      'no resultCount',
      JSON.stringify({ ...makeCopy(), resultCount: undefined }),
    ],
    [
      'a null resultCount',
      JSON.stringify({ ...makeCopy(), resultCount: null }),
    ],
    [
      'an array resultCount',
      JSON.stringify({ ...makeCopy(), resultCount: [] }),
    ],
  ])('gives null for %s', (_name, raw) => {
    expect(parseCopy(raw)).toBeNull();
  });

  it.each([
    'openLabel',
    'closeLabel',
    'emptyText',
    'viewAllLabel',
    'minCharsHint',
    'fromLabel',
  ])('gives null when %s is not text', (key) => {
    expect(parseCopy(JSON.stringify({ ...makeCopy(), [key]: 1 }))).toBeNull();
    expect(
      parseCopy(JSON.stringify({ ...makeCopy(), [key]: null })),
    ).toBeNull();
  });

  it.each(['one', 'many'])(
    'gives null when resultCount.%s is not text',
    (key) => {
      const copy = makeCopy();
      const bad = { ...copy, resultCount: { ...copy.resultCount, [key]: 2 } };
      expect(parseCopy(JSON.stringify(bad))).toBeNull();
    },
  );
});

describe('isSearchEntry and parseIndex', () => {
  it('accepts an entry with every field right', () => {
    expect(isSearchEntry(makeEntry('Whey'))).toBe(true);
    expect(
      isSearchEntry(
        makeEntry('Whey', {
          brand: 'Marca',
          image: '/a.webp',
          categories: ['A'],
          tags: ['b'],
          priceIsFrom: true,
        }),
      ),
    ).toBe(true);
  });

  it.each([
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
    ['no handle', { handle: undefined }],
    ['a numeric handle', { handle: 1 }],
    ['a numeric title', { title: 1 }],
    ['a numeric brand', { brand: 1 }],
    ['an undefined brand', { brand: undefined }],
    ['categories that are not a list', { categories: 'a' }],
    ['categories with a number', { categories: ['a', 1] }],
    ['tags that are not a list', { tags: 'a' }],
    ['tags with a number', { tags: [1] }],
    ['a numeric price', { price: 10 }],
    ['priceIsFrom as text', { priceIsFrom: 'true' }],
    ['a numeric url', { url: 1 }],
    ['an absolute url', { url: 'https://example.com/' }],
    ['a script url', { url: 'javascript:alert(1)' }],
    ['a protocol-relative url', { url: '//example.com/x' }],
    ['a relative url', { url: 'producto/x/' }],
    ['a numeric image', { image: 1 }],
    ['an undefined image', { image: undefined }],
  ])('rejects %s', (_name, over) => {
    const value = isRecordLike(over) ? { ...makeEntry('Whey'), ...over } : over;
    expect(isSearchEntry(value)).toBe(false);
  });

  it('keeps the entries that are right and drops the others', () => {
    const good = makeEntry('Whey');
    expect(parseIndex({ entries: [good, { title: 1 }, null, good] })).toEqual([
      good,
      good,
    ]);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['no entries', {}],
    ['entries that is not a list', { entries: 'x' }],
    ['entries as an object', { entries: {} }],
  ])('gives null for %s', (_name, value) => {
    expect(parseIndex(value)).toBeNull();
  });

  it('gives an empty list for an index without entries', () => {
    expect(parseIndex({ entries: [] })).toEqual([]);
  });
});

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

describe('createIndexLoader', () => {
  const okResponse = (body: unknown): Response =>
    ({ ok: true, json: async () => body }) as unknown as Response;

  it('fetches the url once and gives the prepared index every time', async () => {
    const fetchFn = vi.fn(async () => okResponse({ entries: wheys(2) }));
    const load = createIndexLoader('/search-index.json', fetchFn);
    const [first, second] = await Promise.all([load(), load()]);
    const third = await load();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/search-index.json');
    expect(first).toBe(second);
    expect(third).toBe(first);
    expect(first?.map((item) => item.entry.title)).toEqual([
      'Whey 1',
      'Whey 2',
    ]);
    expect(first?.[0]?.title).toBe('whey 1');
  });

  it('gives null for a failed answer and asks again on the next call', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce({ ok: false } as Response)
      .mockResolvedValueOnce(okResponse({ entries: wheys(1) }));
    const load = createIndexLoader('/i.json', fetchFn);
    expect(await load()).toBeNull();
    expect((await load())?.length).toBe(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('gives null for a failed answer even when its body is a valid index', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue({
      ok: false,
      json: async () => ({ entries: wheys(1) }),
    } as unknown as Response);
    const load = createIndexLoader('/i.json', fetchFn);
    expect(await load()).toBeNull();
  });

  it('gives null when the request throws, and when the body is not JSON or not an index', async () => {
    const throwing = createIndexLoader('/i.json', async () => {
      throw new Error('offline');
    });
    expect(await throwing()).toBeNull();
    const badJson = createIndexLoader(
      '/i.json',
      async () =>
        ({
          ok: true,
          json: async () => {
            throw new Error('bad json');
          },
        }) as unknown as Response,
    );
    expect(await badJson()).toBeNull();
    const notAnIndex = createIndexLoader('/i.json', async () =>
      okResponse({ nope: true }),
    );
    expect(await notAnIndex()).toBeNull();
  });

  it('uses the global fetch when none is given', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    const stub = vi.fn(async () => okResponse({ entries: wheys(1) }));
    Object.defineProperty(globalThis, 'fetch', {
      value: stub,
      configurable: true,
      writable: true,
    });
    try {
      expect((await createIndexLoader('/real.json')())?.length).toBe(1);
      expect(stub).toHaveBeenCalledWith('/real.json');
    } finally {
      if (original) Object.defineProperty(globalThis, 'fetch', original);
    }
  });
});

describe('panelView', () => {
  const index = () => prepareSearch([...wheys(9), makeEntry('Creatina')]);

  it.each(['', ' ', '   '])('is idle for the text %j', (text) => {
    expect(panelView(text, index())).toEqual({ kind: 'idle' });
    expect(panelView(text, undefined)).toEqual({ kind: 'idle' });
  });

  it.each(['w', ' w ', '%', 'ñ'])('asks for more characters for %j', (text) => {
    expect(panelView(text, index())).toEqual({ kind: 'hint' });
  });

  it('is loading while the index has not arrived', () => {
    expect(panelView('whey', undefined)).toEqual({ kind: 'loading' });
  });

  it('is empty when the index could not be loaded', () => {
    expect(panelView('whey', null)).toEqual({ kind: 'empty' });
  });

  it('is empty when nothing matches', () => {
    expect(panelView('zzz', index())).toEqual({ kind: 'empty' });
  });

  it('shows the first SEARCH_MAX_RESULTS matches and counts them all', () => {
    const view = panelView('whey', index());
    expect(view.kind).toBe('results');
    if (view.kind !== 'results') return;
    expect(view.total).toBe(9);
    expect(view.shown.map((e) => e.title)).toEqual([
      'Whey 1',
      'Whey 2',
      'Whey 3',
      'Whey 4',
      'Whey 5',
      'Whey 6',
    ]);
    expect(view.shown).toHaveLength(SEARCH_MAX_RESULTS);
  });

  it('shows every match when there are fewer than the maximum', () => {
    const view = panelView('crea', index());
    expect(view).toEqual({
      kind: 'results',
      shown: [makeEntry('Creatina')],
      total: 1,
    });
  });
});

describe('showsChips', () => {
  it.each<[PanelView, boolean]>([
    [{ kind: 'idle' }, true],
    [{ kind: 'empty' }, true],
    [{ kind: 'hint' }, false],
    [{ kind: 'loading' }, false],
    [{ kind: 'results', shown: wheys(1), total: 1 }, false],
  ])('for %j is %s', (view, expected) => {
    expect(showsChips(view)).toBe(expected);
  });
});

describe('hasMoreResults', () => {
  const results = (shown: number, total: number): PanelView => ({
    kind: 'results',
    shown: wheys(shown),
    total,
  });

  it('is true only when the total is above what is shown', () => {
    expect(hasMoreResults(results(6, 7))).toBe(true);
    expect(hasMoreResults(results(6, 6))).toBe(false);
    expect(hasMoreResults(results(3, 3))).toBe(false);
  });

  it.each<PanelView>([
    { kind: 'idle' },
    { kind: 'hint' },
    { kind: 'loading' },
    { kind: 'empty' },
  ])('is false for the $kind view', (view) => {
    expect(hasMoreResults(view)).toBe(false);
  });
});

describe('the texts', () => {
  it('counts one result and many', () => {
    expect(resultCountText(1, makeCopy())).toBe('1 resultado');
    expect(resultCountText(0, makeCopy())).toBe('0 resultados');
    expect(resultCountText(2, makeCopy())).toBe('2 resultados');
    expect(resultCountText(12, makeCopy())).toBe('12 resultados');
  });

  it('puts the total in the view-all label', () => {
    expect(viewAllText(7, makeCopy())).toBe('Ver todos (7)');
  });

  it('puts the trimmed query in the empty message, as text', () => {
    expect(emptyMessage('  zzz ', makeCopy())).toBe('Nada para «zzz».');
    expect(emptyMessage('{n} <b>&', makeCopy())).toBe('Nada para «{n} <b>&».');
  });

  it('puts the minimum in the hint', () => {
    expect(minCharsMessage(makeCopy(), 2)).toBe('Escribe 2 letras');
  });
});

describe('announcement', () => {
  const copy = makeCopy();

  it('says the count for results', () => {
    const view: PanelView = { kind: 'results', shown: wheys(1), total: 1 };
    expect(announcement(view, 'whey', copy, 2)).toBe('1 resultado');
    expect(announcement({ ...view, total: 8 }, 'whey', copy, 2)).toBe(
      '8 resultados',
    );
  });

  it('says the empty message with the query', () => {
    expect(announcement({ kind: 'empty' }, ' zzz', copy, 2)).toBe(
      'Nada para «zzz».',
    );
  });

  it('says the hint', () => {
    expect(announcement({ kind: 'hint' }, 'w', copy, 2)).toBe(
      'Escribe 2 letras',
    );
  });

  it.each<PanelView>([{ kind: 'idle' }, { kind: 'loading' }])(
    'says nothing for the $kind view',
    (view) => {
      expect(announcement(view, 'x', copy, 2)).toBe('');
    },
  );
});

describe('nextActiveIndex', () => {
  it.each([
    // current, count, direction, expected
    [-1, 3, 'down', 0],
    [0, 3, 'down', 1],
    [1, 3, 'down', 2],
    [2, 3, 'down', 0],
    [0, 1, 'down', 0],
    [-1, 3, 'up', 2],
    [0, 3, 'up', 2],
    [1, 3, 'up', 0],
    [2, 3, 'up', 1],
    [0, 1, 'up', 0],
    [-1, 0, 'down', -1],
    [-1, 0, 'up', -1],
    [0, 0, 'down', -1],
    [0, -1, 'up', -1],
  ] as const)(
    'from %i of %i going %s gives %i',
    (current, count, direction, expected) => {
      expect(nextActiveIndex(current, count, direction)).toBe(expected);
    },
  );
});

describe('where the keys go', () => {
  it('builds the search page address from the trimmed text', () => {
    expect(searchPageUrl(' whey protein ')).toBe('/buscar/?q=whey%20protein');
    expect(searchPageUrl('proteína')).toBe('/buscar/?q=prote%C3%ADna');
  });

  it.each(['', ' ', 'w', ' w '])(
    'has no search page address for %j',
    (text) => {
      expect(searchPageUrl(text)).toBeNull();
    },
  );

  it('sends Enter to the active result, else to the search page', () => {
    const active = makeEntry('Whey', { url: '/producto/whey/' });
    expect(enterTarget('whey', active)).toBe('/producto/whey/');
    expect(enterTarget('', active)).toBe('/producto/whey/');
    expect(enterTarget('whey', undefined)).toBe('/buscar/?q=whey');
    expect(enterTarget('w', undefined)).toBeNull();
    expect(enterTarget('', undefined)).toBeNull();
  });

  it('clears a field with text and closes an empty one', () => {
    expect(escapeAction('a')).toBe('clear');
    expect(escapeAction(' ')).toBe('clear');
    expect(escapeAction('')).toBe('close');
  });

  it('names the options by position', () => {
    expect(optionId(0)).toBe('search-option-0');
    expect(optionId(12)).toBe('search-option-12');
  });
});

describe('isOutside', () => {
  it('is true for a node in none of the regions, false inside one', () => {
    document.body.innerHTML =
      '<div id="a"><span id="a1"></span></div><div id="b"></div><p id="c"></p>';
    const a = document.getElementById('a') as HTMLElement;
    const b = document.getElementById('b') as HTMLElement;
    const a1 = document.getElementById('a1') as HTMLElement;
    const c = document.getElementById('c') as HTMLElement;
    expect(isOutside(c, [a, b])).toBe(true);
    expect(isOutside(a1, [a, b])).toBe(false);
    expect(isOutside(a, [a, b])).toBe(false);
    expect(isOutside(b, [a, b])).toBe(false);
    expect(isOutside(c, [])).toBe(true);
  });

  it('is false for null and for what is not a node', () => {
    expect(isOutside(null, [document.body])).toBe(false);
    expect(isOutside(new EventTarget(), [document.body])).toBe(false);
  });
});

const TEMPLATE = `<template data-search-option>
  <li role="option" aria-selected="false">
    <a href="/" tabindex="-1">
      <span><img alt="" /></span>
      <span data-brand></span><span data-title></span>
      <span data-from></span><span data-price></span>
    </a>
  </li>
</template>`;

const PANEL_HTML = `
<button id="search-button" type="button" aria-expanded="false" aria-label="Abrir"></button>
<button id="other" type="button">otro</button>
<div id="search-panel" data-search-panel hidden>
  <input data-search-input role="combobox" aria-expanded="false" />
  <button type="button" data-search-clear hidden>x</button>
  <p data-search-live role="status"></p>
  <div data-search-idle>
    <button type="button" data-search-term="proteína">proteína</button>
    <button type="button" data-search-term="creatina">creatina</button>
    <a href="/tienda/proteinas/" id="category">Proteínas</a>
  </div>
  <p data-search-hint hidden></p>
  <p data-search-empty hidden></p>
  <div data-search-results hidden>
    <p data-search-count></p>
    <a data-search-view-top href="/tienda/" hidden>Ver todos</a>
    <ul role="listbox" data-search-list></ul>
    <a data-search-view-all href="/tienda/" hidden>Ver todos</a>
  </div>
  ${TEMPLATE}
</div>`;

interface Mounted {
  panel: HTMLElement;
  button: HTMLElement;
  input: HTMLInputElement;
  api: SearchPanel;
  navigate: ReturnType<typeof vi.fn<(url: string) => void>>;
  fetchFn: ReturnType<typeof vi.fn<typeof fetch>>;
  q: <T extends Element>(selector: string) => T;
  type: (text: string) => void;
  press: (key: string, target?: EventTarget) => KeyboardEvent;
  titles: () => string[];
}

let mounted: Mounted | undefined;

/** The panel markup in the page and the script wired to it, with a fake index of `entries`. */
function mount(
  entries: SearchEntry[] = wheys(),
  copy: SearchPanelCopy = makeCopy(),
  response?: Response,
): Mounted {
  document.body.innerHTML = PANEL_HTML;
  const panel = document.getElementById('search-panel') as HTMLElement;
  const button = document.getElementById('search-button') as HTMLElement;
  const q = <T extends Element>(selector: string): T => {
    const found = panel.querySelector<T>(selector);
    if (!found) throw new Error(`missing ${selector}`);
    return found;
  };
  const input = q<HTMLInputElement>('[data-search-input]');
  const navigate = vi.fn<(url: string) => void>();
  const fetchFn = vi.fn<typeof fetch>(
    async () =>
      response ??
      ({ ok: true, json: async () => ({ entries }) } as unknown as Response),
  );
  const api = initSearchPanel({ button, panel, copy, fetchFn, navigate });
  const type = (text: string): void => {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const press = (key: string, target: EventTarget = input): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
  };
  const titles = (): string[] =>
    Array.from(panel.querySelectorAll('[role="option"] [data-title]')).map(
      (el) => el.textContent ?? '',
    );
  mounted = {
    panel,
    button,
    input,
    api,
    navigate,
    fetchFn,
    q,
    type,
    press,
    titles,
  };
  return mounted;
}

/** Lets the promises of the index load finish. */
const settle = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(0);
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  mounted?.api.destroy();
  mounted = undefined;
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('buildOption', () => {
  const template = (): HTMLTemplateElement => {
    document.body.innerHTML = TEMPLATE;
    return document.querySelector('template') as HTMLTemplateElement;
  };

  it('fills a row with the entry', () => {
    const option = buildOption(
      template(),
      makeEntry('Whey Gold', {
        brand: 'Marca',
        price: '$15.00',
        priceIsFrom: true,
        url: '/producto/whey-gold/',
        image: '/_astro/whey.webp',
      }),
      3,
      'Desde',
    );
    expect(option.id).toBe('search-option-3');
    expect(option.getAttribute('role')).toBe('option');
    expect(option.querySelector('a')?.getAttribute('href')).toBe(
      '/producto/whey-gold/',
    );
    expect(option.querySelector('[data-title]')?.textContent).toBe('Whey Gold');
    expect(option.querySelector('[data-brand]')?.textContent).toBe('Marca');
    expect(option.querySelector('[data-brand]')?.hasAttribute('hidden')).toBe(
      false,
    );
    expect(option.querySelector('[data-from]')?.textContent).toBe('Desde');
    expect(option.querySelector('[data-from]')?.hasAttribute('hidden')).toBe(
      false,
    );
    expect(option.querySelector('[data-price]')?.textContent).toBe('$15.00');
    expect(option.querySelector('img')?.getAttribute('src')).toBe(
      '/_astro/whey.webp',
    );
  });

  it('hides the brand and the "from" word, and drops the image, when the entry has none', () => {
    const option = buildOption(template(), makeEntry('Whey'), 0, 'Desde');
    expect(option.querySelector('[data-brand]')?.hasAttribute('hidden')).toBe(
      true,
    );
    expect(option.querySelector('[data-brand]')?.textContent).toBe('');
    expect(option.querySelector('[data-from]')?.hasAttribute('hidden')).toBe(
      true,
    );
    expect(option.querySelector('img')).toBeNull();
  });

  it('does not change the template', () => {
    const t = template();
    buildOption(t, makeEntry('Whey'), 0, 'Desde');
    expect(t.content.querySelector('[data-title]')?.textContent).toBe('');
    expect(t.content.querySelector('li')?.id).toBe('');
  });

  it('writes hostile text as text and sets attributes with setAttribute', () => {
    const hostile = `<img src=x onerror=alert(1)> & "quoted" 'single' </li><script>1</script>`;
    const entry = makeEntry(hostile, {
      brand: '<b>Marca</b>',
      price: '<i>$1</i>',
      image: '/a.webp" onerror="alert(1)',
    });
    const option = buildOption(template(), entry, 0, '<u>Desde</u>');
    expect(option.querySelector('[data-title]')?.textContent).toBe(hostile);
    expect(option.querySelector('[data-title]')?.children).toHaveLength(0);
    expect(option.querySelector('[data-brand]')?.textContent).toBe(
      '<b>Marca</b>',
    );
    expect(option.querySelector('[data-brand]')?.children).toHaveLength(0);
    expect(option.querySelector('[data-from]')?.textContent).toBe(
      '<u>Desde</u>',
    );
    expect(option.querySelector('[data-price]')?.textContent).toBe('<i>$1</i>');
    const img = option.querySelector('img');
    expect(img?.getAttribute('src')).toBe('/a.webp" onerror="alert(1)');
    expect(img?.hasAttribute('onerror')).toBe(false);
    expect(option.querySelectorAll('script')).toHaveLength(0);
    expect(option.querySelectorAll('img')).toHaveLength(1);
  });

  it('writes the href with setAttribute', () => {
    const spy = vi.spyOn(Element.prototype, 'setAttribute');
    buildOption(template(), makeEntry('Whey'), 0, 'Desde');
    expect(spy).toHaveBeenCalledWith('href', '/producto/whey/');
    spy.mockRestore();
  });
});

describe('initSearchPanel: markup', () => {
  it('names the missing part', () => {
    document.body.innerHTML = '<button id="b"></button><div id="p"></div>';
    expect(() =>
      initSearchPanel({
        button: document.getElementById('b') as HTMLElement,
        panel: document.getElementById('p') as HTMLElement,
        copy: makeCopy(),
      }),
    ).toThrow('Search panel: missing [data-search-input]');
  });
});

describe('initSearchPanel: opening and closing', () => {
  it('starts closed and opens with the button, which then names the close', () => {
    const m = mount();
    expect(m.api.isOpen()).toBe(false);
    m.button.click();
    expect(m.api.isOpen()).toBe(true);
    expect(m.panel.hidden).toBe(false);
    expect(m.button.getAttribute('aria-expanded')).toBe('true');
    expect(m.button.getAttribute('aria-label')).toBe('Cerrar');
    expect(document.activeElement).toBe(m.input);
  });

  it('closes with the button again, and puts focus back on it', () => {
    const m = mount();
    m.button.click();
    m.button.click();
    expect(m.api.isOpen()).toBe(false);
    expect(m.panel.hidden).toBe(true);
    expect(m.button.getAttribute('aria-expanded')).toBe('false');
    expect(m.button.getAttribute('aria-label')).toBe('Abrir');
    expect(document.activeElement).toBe(m.button);
  });

  it('opens and closes through the api, and a second open or close changes nothing', () => {
    const m = mount();
    m.api.open();
    m.input.focus();
    m.api.open();
    expect(m.api.isOpen()).toBe(true);
    m.api.close(false);
    m.api.close(true);
    expect(m.api.isOpen()).toBe(false);
    expect(document.activeElement).not.toBe(m.button);
  });

  it('leaves focus where it is when it closes without restoring', () => {
    const m = mount();
    m.api.open();
    m.api.close(false);
    expect(document.activeElement).not.toBe(m.button);
  });

  it('shows the popular terms and the categories when it opens', () => {
    const m = mount();
    m.api.open();
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(false);
    expect(m.q<HTMLElement>('[data-search-hint]').hidden).toBe(true);
    expect(m.q<HTMLElement>('[data-search-empty]').hidden).toBe(true);
    expect(m.q<HTMLElement>('[data-search-results]').hidden).toBe(true);
    expect(m.q<HTMLElement>('[data-search-clear]').hidden).toBe(true);
    expect(m.input.getAttribute('aria-expanded')).toBe('true');
  });

  it('empties the live region when it closes', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(m.q('[data-search-live]').textContent).toBe('9 resultados');
    m.api.close(false);
    expect(m.q('[data-search-live]').textContent).toBe('');
  });
});

describe('initSearchPanel: the index', () => {
  it('is fetched once, on the first open, whatever the number of opens', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.api.close(false);
    m.api.open();
    await settle();
    m.type('whey');
    await settle();
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
    expect(m.fetchFn).toHaveBeenCalledWith('/search-index.json');
  });

  it('is fetched once when the icon is hovered or focused before the first open', async () => {
    const m = mount();
    m.button.dispatchEvent(new Event('pointerenter'));
    m.button.dispatchEvent(new Event('focus'));
    await settle();
    m.api.open();
    await settle();
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
  });

  it('does not render the results on a prefetch while the panel is closed', async () => {
    const m = mount();
    m.input.value = 'whey';
    m.button.dispatchEvent(new Event('pointerenter'));
    await settle();
    expect(m.titles()).toEqual([]);
  });

  it('shows the results at once on a later open, from the index it already has', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.api.close(false);
    m.api.open();
    expect(m.titles()).toHaveLength(6);
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
  });

  it('shows nothing while the index loads, then the results', async () => {
    const m = mount();
    m.api.open();
    m.type('whey');
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(true);
    expect(m.q<HTMLElement>('[data-search-results]').hidden).toBe(true);
    expect(m.q<HTMLElement>('[data-search-empty]').hidden).toBe(true);
    expect(m.q<HTMLElement>('[data-search-hint]').hidden).toBe(true);
    await settle();
    expect(m.titles()).toHaveLength(6);
  });

  it('says nothing was found when the index cannot be loaded, and retries on the next open', async () => {
    const m = mount(wheys(), makeCopy(), { ok: false } as Response);
    m.api.open();
    m.type('whey');
    await settle();
    expect(m.q<HTMLElement>('[data-search-empty]').hidden).toBe(false);
    expect(m.q('[data-search-empty]').textContent).toBe('Nada para «whey».');
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(false);
    expect(m.input.value).toBe('whey');
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
    m.fetchFn.mockResolvedValue({
      ok: true,
      json: async () => ({ entries: wheys() }),
    } as unknown as Response);
    m.api.close(false);
    m.api.open();
    expect(m.q<HTMLElement>('[data-search-empty]').hidden).toBe(true);
    await settle();
    expect(m.fetchFn).toHaveBeenCalledTimes(2);
    expect(m.titles()).toHaveLength(6);
  });

  it('still shows the popular terms and the categories when the index cannot be loaded', async () => {
    const m = mount(wheys(), makeCopy(), { ok: false } as Response);
    m.api.open();
    await settle();
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(false);
  });
});

describe('initSearchPanel: typing', () => {
  it('lists the best 6 matches, as options in a listbox, with the count', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    expect(m.titles()).toEqual([
      'Whey 1',
      'Whey 2',
      'Whey 3',
      'Whey 4',
      'Whey 5',
      'Whey 6',
    ]);
    expect(m.q<HTMLElement>('[data-search-results]').hidden).toBe(false);
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(true);
    expect(m.q('[data-search-count]').textContent).toBe('9 resultados');
    expect(m.input.getAttribute('aria-expanded')).toBe('true');
    expect(m.q<HTMLElement>('[data-search-clear]').hidden).toBe(false);
    const ids = Array.from(m.panel.querySelectorAll('[role="option"]')).map(
      (el) => el.id,
    );
    expect(ids).toEqual([0, 1, 2, 3, 4, 5].map(optionId));
  });

  it('replaces the rows on the next keystroke', async () => {
    const m = mount([...wheys(2), makeEntry('Creatina')]);
    m.api.open();
    await settle();
    m.type('whey');
    expect(m.titles()).toEqual(['Whey 1', 'Whey 2']);
    m.type('crea');
    expect(m.titles()).toEqual(['Creatina']);
  });

  it('links "ver todos" to the search page when there are more matches than rows', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type(' whey ');
    const link = m.q<HTMLAnchorElement>('[data-search-view-all]');
    expect(link.hidden).toBe(false);
    expect(link.textContent).toBe('Ver todos (9)');
    expect(link.getAttribute('href')).toBe('/buscar/?q=whey');
  });

  it('hides "ver todos" when every match is shown', async () => {
    const m = mount(wheys(6));
    m.api.open();
    await settle();
    m.type('whey');
    expect(m.titles()).toHaveLength(6);
    expect(m.q<HTMLElement>('[data-search-view-all]').hidden).toBe(true);
    m.type('whey 1');
    expect(m.q<HTMLElement>('[data-search-view-all]').hidden).toBe(true);
  });

  it('links "ver todos" at the top, beside the count and above the list, to the same page as the one at the end', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type(' whey ');
    const top = m.q<HTMLAnchorElement>('[data-search-view-top]');
    expect(top.hidden).toBe(false);
    expect(top.textContent).toBe('Ver todos');
    expect(top.getAttribute('href')).toBe('/buscar/?q=whey');
    expect(top.compareDocumentPosition(m.q('[data-search-list]'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('hides the link at the top with the one at the end when every match is shown', async () => {
    const m = mount(wheys(6));
    m.api.open();
    await settle();
    m.type('whey');
    expect(m.q<HTMLElement>('[data-search-view-top]').hidden).toBe(true);
    expect(m.q<HTMLElement>('[data-search-view-all]').hidden).toBe(true);
  });

  it('shows "ver todos" again after it was hidden', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey 1');
    expect(m.q<HTMLElement>('[data-search-view-all]').hidden).toBe(true);
    m.type('whey');
    expect(m.q<HTMLElement>('[data-search-view-all]').hidden).toBe(false);
  });

  it('fills the hint, the empty message and the count only in their own view', async () => {
    const m = mount();
    m.api.open();
    await settle();
    expect(m.q('[data-search-hint]').textContent).toBe('');
    expect(m.q('[data-search-empty]').textContent).toBe('');
    expect(m.q('[data-search-count]').textContent).toBe('');
    expect(m.q('[data-search-view-all]').getAttribute('href')).toBe('/tienda/');
    m.type('whey');
    await settle();
    expect(m.q('[data-search-hint]').textContent).toBe('');
    expect(m.q('[data-search-empty]').textContent).toBe('');
    expect(m.q('[data-search-count]').textContent).toBe('9 resultados');
  });

  it('shows the hint below the minimum, with the minimum filled in', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('w');
    expect(m.q<HTMLElement>('[data-search-hint]').hidden).toBe(false);
    expect(m.q('[data-search-hint]').textContent).toBe('Escribe 2 letras');
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(true);
    expect(m.titles()).toEqual([]);
    expect(m.input.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows the empty message with the typed text when nothing matches', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('zzz');
    expect(m.q<HTMLElement>('[data-search-empty]').hidden).toBe(false);
    expect(m.q('[data-search-empty]').textContent).toBe('Nada para «zzz».');
    expect(m.q<HTMLElement>('[data-search-results]').hidden).toBe(true);
    expect(m.titles()).toEqual([]);
  });

  it('keeps the typed text and shows the popular terms and the categories under the empty message', async () => {
    const m = mount([makeEntry('Proteína Vegana'), makeEntry('Creatina')]);
    m.api.open();
    await settle();
    m.type('zzz');
    expect(m.input.value).toBe('zzz');
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(false);
    expect(m.q<HTMLElement>('[data-search-hint]').hidden).toBe(true);
    m.q<HTMLElement>('[data-search-term="creatina"]').click();
    expect(m.input.value).toBe('creatina');
    expect(m.titles()).toEqual(['Creatina']);
    expect(m.q<HTMLElement>('[data-search-empty]').hidden).toBe(true);
  });

  it('hides the popular terms and the categories under the hint and the results', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('w');
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(true);
    m.type('whey');
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(true);
  });

  it('writes a hostile query into the empty message as text', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('<img src=x onerror=alert(1)>');
    const empty = m.q('[data-search-empty]');
    expect(empty.textContent).toBe('Nada para «<img src=x onerror=alert(1)>».');
    expect(empty.children).toHaveLength(0);
  });

  it('renders products with hostile data as text', async () => {
    const hostile = `Whey <b>&amp;</b> "x" 'y'`;
    const m = mount([
      makeEntry(hostile, { brand: '<i>b</i>', price: '$<u>1</u>' }),
    ]);
    m.api.open();
    await settle();
    m.type('whey');
    expect(m.titles()).toEqual([hostile]);
    expect(
      m.panel.querySelectorAll(
        '[role="option"] b, [role="option"] i, [role="option"] u',
      ),
    ).toHaveLength(0);
    expect(m.q('[data-brand]').textContent).toBe('<i>b</i>');
    expect(m.q('[data-price]').textContent).toBe('$<u>1</u>');
  });

  it('shows "Desde" only for a price that is the lowest of several', async () => {
    const m = mount([
      makeEntry('Whey A', { priceIsFrom: true }),
      makeEntry('Whey B'),
    ]);
    m.api.open();
    await settle();
    m.type('whey');
    const rows = Array.from(m.panel.querySelectorAll('[role="option"]'));
    expect(
      rows.map((row) =>
        row.querySelector('[data-from]')?.hasAttribute('hidden'),
      ),
    ).toEqual([false, true]);
    expect(rows[0]?.querySelector('[data-from]')?.textContent).toBe('Desde');
  });
});

describe('initSearchPanel: the live region', () => {
  it('says the count 300 ms after the last keystroke, not before', async () => {
    const m = mount();
    m.api.open();
    await settle();
    const live = m.q('[data-search-live]');
    m.type('wh');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS - 1);
    expect(live.textContent).toBe('');
    m.type('whe');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS - 1);
    expect(live.textContent).toBe('');
    await vi.advanceTimersByTimeAsync(1);
    expect(live.textContent).toBe('9 resultados');
  });

  it('says one result in the singular', async () => {
    const m = mount([makeEntry('Creatina')]);
    m.api.open();
    await settle();
    m.type('crea');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(m.q('[data-search-live]').textContent).toBe('1 resultado');
  });

  it('says the empty message, and the hint, and then nothing when the field is cleared', async () => {
    const m = mount();
    m.api.open();
    await settle();
    const live = m.q('[data-search-live]');
    m.type('zzz');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(live.textContent).toBe('Nada para «zzz».');
    m.type('z');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(live.textContent).toBe('Escribe 2 letras');
    m.type('');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(live.textContent).toBe('');
  });

  it('does not say anything after the panel closed', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.api.close(false);
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS * 2);
    expect(m.q('[data-search-live]').textContent).toBe('');
  });

  it('does not say anything after destroy', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.api.destroy();
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS * 2);
    expect(m.q('[data-search-live]').textContent).toBe('');
  });
});

describe('initSearchPanel: the keys', () => {
  const activeId = (m: Mounted): string | null =>
    m.input.getAttribute('aria-activedescendant');
  const selected = (m: Mounted): string[] =>
    Array.from(m.panel.querySelectorAll('[role="option"]'))
      .filter((el) => el.getAttribute('aria-selected') === 'true')
      .map((el) => el.id);

  const openWithResults = async (entries = wheys()): Promise<Mounted> => {
    const m = mount(entries);
    m.api.open();
    await settle();
    m.type('whey');
    return m;
  };

  it('starts with no active option, and every option unselected', async () => {
    const m = await openWithResults();
    expect(activeId(m)).toBeNull();
    expect(selected(m)).toEqual([]);
    expect(
      Array.from(m.panel.querySelectorAll('[role="option"]')).every(
        (el) => el.getAttribute('aria-selected') === 'false',
      ),
    ).toBe(true);
  });

  it('moves the active option down and wraps from the last to the first', async () => {
    const m = await openWithResults();
    const seen: (string | null)[] = [];
    for (let i = 0; i < 7; i++) {
      const event = m.press('ArrowDown');
      expect(event.defaultPrevented).toBe(true);
      seen.push(activeId(m));
      expect(selected(m)).toEqual(
        activeId(m) === null ? [] : [activeId(m) as string],
      );
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 0].map(optionId));
  });

  it('moves up from nothing to the last option and wraps from the first to the last', async () => {
    const m = await openWithResults();
    const seen: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      expect(m.press('ArrowUp').defaultPrevented).toBe(true);
      seen.push(activeId(m));
    }
    expect(seen).toEqual([5, 4, 3].map(optionId));
    m.press('ArrowDown');
    m.press('ArrowDown');
    m.press('ArrowDown');
    expect(activeId(m)).toBe(optionId(0));
    m.press('ArrowUp');
    expect(activeId(m)).toBe(optionId(5));
  });

  it('scrolls the active option into view', async () => {
    const m = await openWithResults();
    const spy = vi.fn();
    Element.prototype.scrollIntoView = spy;
    m.press('ArrowDown');
    expect(spy).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('forgets the active option when the results change', async () => {
    const m = await openWithResults();
    m.press('ArrowDown');
    m.type('whey 2');
    expect(activeId(m)).toBeNull();
    expect(selected(m)).toEqual([]);
  });

  it('leaves the arrow keys alone when there are no options', async () => {
    const m = mount();
    m.api.open();
    await settle();
    expect(m.press('ArrowDown').defaultPrevented).toBe(false);
    m.type('zzz');
    expect(m.press('ArrowUp').defaultPrevented).toBe(false);
    expect(activeId(m)).toBeNull();
  });

  it('does nothing with the arrow keys before any results are listed', () => {
    const m = mount();
    expect(m.press('ArrowDown').defaultPrevented).toBe(false);
    expect(m.press('ArrowUp').defaultPrevented).toBe(false);
    expect(activeId(m)).toBeNull();
  });

  it('follows the active option on Enter', async () => {
    const m = await openWithResults();
    m.press('ArrowDown');
    m.press('ArrowDown');
    const event = m.press('Enter');
    expect(event.defaultPrevented).toBe(true);
    expect(m.navigate).toHaveBeenCalledTimes(1);
    expect(m.navigate).toHaveBeenCalledWith('/producto/whey-2/');
  });

  it('goes to the search page on Enter with no active option', async () => {
    const m = await openWithResults();
    const event = m.press('Enter');
    expect(event.defaultPrevented).toBe(true);
    expect(m.navigate).toHaveBeenCalledWith('/buscar/?q=whey');
  });

  it('goes to the search page on Enter even when nothing matched', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('zzz');
    m.press('Enter');
    expect(m.navigate).toHaveBeenCalledWith('/buscar/?q=zzz');
  });

  it('does nothing on Enter when the text is too short to search', async () => {
    const m = mount();
    m.api.open();
    await settle();
    expect(m.press('Enter').defaultPrevented).toBe(false);
    m.type('w');
    expect(m.press('Enter').defaultPrevented).toBe(false);
    expect(m.navigate).not.toHaveBeenCalled();
  });

  it('ignores the other keys', async () => {
    const m = await openWithResults();
    for (const key of ['a', 'Tab', 'ArrowLeft', 'Home']) {
      expect(m.press(key).defaultPrevented).toBe(false);
    }
    expect(activeId(m)).toBeNull();
    expect(m.navigate).not.toHaveBeenCalled();
  });

  it('navigates with the page by default', async () => {
    document.body.innerHTML = PANEL_HTML;
    const assign = vi.fn();
    const original = Object.getOwnPropertyDescriptor(window, 'location');
    Object.defineProperty(window, 'location', {
      value: { assign },
      configurable: true,
    });
    const panel = document.getElementById('search-panel') as HTMLElement;
    const input = panel.querySelector(
      '[data-search-input]',
    ) as HTMLInputElement;
    const api = initSearchPanel({
      button: document.getElementById('search-button') as HTMLElement,
      panel,
      copy: makeCopy(),
      fetchFn: vi.fn(
        async () =>
          ({
            ok: true,
            json: async () => ({ entries: [] }),
          }) as unknown as Response,
      ),
    });
    try {
      api.open();
      input.value = 'whey';
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          cancelable: true,
        }),
      );
      expect(assign).toHaveBeenCalledWith('/buscar/?q=whey');
    } finally {
      api.destroy();
      if (original) Object.defineProperty(window, 'location', original);
    }
  });
});

describe('initSearchPanel: Escape', () => {
  it('clears a field with text first and keeps the panel open, with focus in the field', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    const event = m.press('Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(m.input.value).toBe('');
    expect(m.api.isOpen()).toBe(true);
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(false);
    expect(m.q<HTMLElement>('[data-search-clear]').hidden).toBe(true);
    expect(document.activeElement).toBe(m.input);
  });

  it('closes an empty panel with the second Escape and returns focus to the icon', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.press('Escape');
    const event = m.press('Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(m.api.isOpen()).toBe(false);
    expect(m.panel.hidden).toBe(true);
    expect(document.activeElement).toBe(m.button);
  });

  it('works from a chip or the icon, wherever focus is', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.press('Escape', m.q('[data-search-term]'));
    expect(m.api.isOpen()).toBe(false);
    m.api.open();
    m.press('Escape', m.button);
    expect(m.api.isOpen()).toBe(false);
  });

  it('puts focus back in the field when it clears the text from a chip', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    const chip = m.q<HTMLElement>('[data-search-term]');
    chip.focus();
    m.press('Escape', chip);
    expect(m.input.value).toBe('');
    expect(m.api.isOpen()).toBe(true);
    expect(document.activeElement).toBe(m.input);
  });

  it('is ignored while the panel is closed', () => {
    const m = mount();
    expect(m.press('Escape', document.body).defaultPrevented).toBe(false);
  });

  it('ignores other keys pressed outside the field', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.press('a', document.body);
    expect(m.api.isOpen()).toBe(true);
    expect(m.input.value).toBe('whey');
  });
});

describe('initSearchPanel: the clear button and the chips', () => {
  it('clears the field and focuses it', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    const clear = m.q<HTMLElement>('[data-search-clear]');
    clear.focus();
    clear.click();
    expect(m.input.value).toBe('');
    expect(document.activeElement).toBe(m.input);
    expect(m.q<HTMLElement>('[data-search-idle]').hidden).toBe(false);
  });

  it('fills the field with a popular term, searches it and focuses the field', async () => {
    const m = mount([makeEntry('Proteína Vegana'), makeEntry('Creatina')]);
    m.api.open();
    await settle();
    const chip = m.q<HTMLElement>('[data-search-term="proteína"]');
    chip.focus();
    chip.click();
    expect(m.input.value).toBe('proteína');
    expect(m.titles()).toEqual(['Proteína Vegana']);
    expect(document.activeElement).toBe(m.input);
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(m.q('[data-search-live]').textContent).toBe('1 resultado');
  });

  it('leaves the field alone for a click that is not on a chip', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.q<HTMLElement>('[data-search-count]').click();
    m.q<HTMLElement>('#category').click();
    expect(m.input.value).toBe('whey');
  });

  it('ignores a click whose target is not an element', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.panel.dispatchEvent(new Event('click', { bubbles: true }));
    expect(m.input.value).toBe('whey');
  });
});

describe('initSearchPanel: leaving the panel', () => {
  it('closes on a press outside, without taking focus', async () => {
    const m = mount();
    m.api.open();
    await settle();
    const other = document.getElementById('other') as HTMLElement;
    other.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(m.api.isOpen()).toBe(false);
    expect(document.activeElement).not.toBe(m.button);
  });

  it('stays open on a press inside the panel or on the icon', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.q('[data-search-term]').dispatchEvent(
      new Event('pointerdown', { bubbles: true }),
    );
    m.button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(m.api.isOpen()).toBe(true);
  });

  it('ignores a press when it is closed', () => {
    const m = mount();
    const other = document.getElementById('other') as HTMLElement;
    other.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(m.api.isOpen()).toBe(false);
    expect(m.button.getAttribute('aria-expanded')).toBe('false');
  });

  const focusOut = (from: Element, to: Element | null): void => {
    from.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: to }),
    );
  };

  it('closes when focus moves from the panel to somewhere outside', async () => {
    const m = mount();
    m.api.open();
    await settle();
    focusOut(m.input, document.getElementById('other'));
    expect(m.api.isOpen()).toBe(false);
  });

  it('closes when focus moves from the icon to somewhere outside', async () => {
    const m = mount();
    m.api.open();
    await settle();
    focusOut(m.button, document.getElementById('other'));
    expect(m.api.isOpen()).toBe(false);
  });

  it('stays open when focus moves inside the panel, between panel and icon, or to nothing', async () => {
    const m = mount();
    m.api.open();
    await settle();
    focusOut(m.input, m.q('[data-search-term]'));
    focusOut(m.input, m.button);
    focusOut(m.button, m.input);
    focusOut(m.input, null);
    expect(m.api.isOpen()).toBe(true);
  });

  it('ignores a focus change when it is closed', () => {
    const m = mount();
    focusOut(m.input, document.getElementById('other'));
    expect(m.button.getAttribute('aria-label')).toBe('Abrir');
  });

  it('leaves focus on the element it moved to, and does not send it back to the icon', async () => {
    const m = mount();
    m.api.open();
    await settle();
    const other = document.getElementById('other') as HTMLElement;
    other.focus();
    focusOut(m.input, other);
    expect(m.api.isOpen()).toBe(false);
    expect(document.activeElement).toBe(other);
  });
});

describe('initSearchPanel: destroy', () => {
  it('removes the listeners', async () => {
    const m = mount();
    m.api.destroy();
    m.button.click();
    expect(m.api.isOpen()).toBe(false);
    expect(m.fetchFn).not.toHaveBeenCalled();
  });

  it('stops the icon from loading the index on hover or focus', () => {
    const m = mount();
    m.api.destroy();
    m.button.dispatchEvent(new Event('focus'));
    m.button.dispatchEvent(new Event('pointerenter'));
    expect(m.fetchFn).not.toHaveBeenCalled();
  });

  it('stops the field from taking keys, the clear button and the chips after destroy', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.api.destroy();
    expect(m.press('ArrowDown').defaultPrevented).toBe(false);
    m.q<HTMLElement>('[data-search-clear]').click();
    expect(m.input.value).toBe('whey');
    m.q<HTMLElement>('[data-search-term]').click();
    expect(m.input.value).toBe('whey');
  });

  it('stops Escape from clearing the field after destroy', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.type('whey');
    m.api.destroy();
    m.press('Escape', document.body);
    expect(m.input.value).toBe('whey');
  });

  it('stops closing on a focus change after destroy', async () => {
    const m = mount();
    m.api.open();
    await settle();
    m.api.destroy();
    const other = document.getElementById('other') as HTMLElement;
    m.input.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: other }),
    );
    expect(m.api.isOpen()).toBe(true);
  });
});

describe('createSearchReporter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('has a one second delay', () => {
    expect(SEARCH_REPORT_DELAY_MS).toBe(1000);
  });

  it('reports the trimmed text after the given delay', () => {
    const report = vi.fn();
    const reporter = createSearchReporter(report, 50);
    reporter.change('  whey ');
    vi.advanceTimersByTime(49);
    expect(report).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(report).toHaveBeenCalledExactlyOnceWith('whey');
  });

  it('reports the same text twice in a row once, and a different text after it', () => {
    const report = vi.fn();
    const reporter = createSearchReporter(report, 50);
    reporter.change('whey');
    reporter.flush();
    reporter.change('whey');
    reporter.flush();
    reporter.change('creatina');
    reporter.flush();
    expect(report.mock.calls).toEqual([['whey'], ['creatina']]);
  });

  it('flushes nothing when nothing waits, and cancel forgets the waiting text', () => {
    const report = vi.fn();
    const reporter = createSearchReporter(report, 50);
    reporter.flush();
    reporter.change('whey');
    reporter.cancel();
    reporter.flush();
    vi.advanceTimersByTime(100);
    expect(report).not.toHaveBeenCalled();
  });

  it('forgets a waiting text when the next one is too short', () => {
    const report = vi.fn();
    const reporter = createSearchReporter(report, 50);
    reporter.change('whey');
    reporter.change('w');
    reporter.flush();
    vi.advanceTimersByTime(100);
    expect(report).not.toHaveBeenCalled();
  });

  it('does not report a text that looks personal, when the delay ends or on flush', () => {
    const report = vi.fn();
    const reporter = createSearchReporter(report, 50);
    reporter.change('0986424406');
    vi.advanceTimersByTime(50);
    expect(report).not.toHaveBeenCalled();
    reporter.change('juan@correo.ec');
    reporter.flush();
    vi.advanceTimersByTime(50);
    expect(report).not.toHaveBeenCalled();
  });

  it('forgets the waiting search when the text becomes personal before the delay ends', () => {
    const report = vi.fn();
    const reporter = createSearchReporter(report, 50);
    reporter.change('whey');
    reporter.change('whey 098 642 4406');
    reporter.flush();
    vi.advanceTimersByTime(50);
    expect(report).not.toHaveBeenCalled();
  });

  it('reports the searches around a personal text, each once', () => {
    const report = vi.fn();
    const reporter = createSearchReporter(report, 50);
    reporter.change('whey');
    reporter.flush();
    reporter.change('0986424406');
    reporter.flush();
    reporter.change('creatina');
    reporter.flush();
    expect(report.mock.calls).toEqual([['whey'], ['creatina']]);
  });
});

describe('initSearchPanel: the field says "false" once the results are closed', () => {
  const openWithResults = async (): Promise<Mounted> => {
    const m = mount();
    m.button.click();
    await settle();
    m.type('whey');
    expect(m.input.getAttribute('aria-expanded')).toBe('true');
    return m;
  };

  it('after the second Esc, which clears the text first', async () => {
    const m = await openWithResults();
    m.press('Escape');
    expect(m.input.value).toBe('');
    expect(m.input.getAttribute('aria-expanded')).toBe('true');
    m.press('Escape');
    expect(m.api.isOpen()).toBe(false);
    expect(m.input.getAttribute('aria-expanded')).toBe('false');
  });

  it('after a press outside the panel', async () => {
    const m = await openWithResults();
    document
      .getElementById('other')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(m.api.isOpen()).toBe(false);
    expect(m.input.getAttribute('aria-expanded')).toBe('false');
  });

  it('after Enter chooses the active result', async () => {
    const m = await openWithResults();
    m.press('ArrowDown');
    m.press('Enter');
    expect(m.navigate).toHaveBeenCalledWith('/producto/whey-1/');
    expect(m.api.isOpen()).toBe(false);
    expect(m.input.getAttribute('aria-expanded')).toBe('false');
  });

  it('after the page is left for the back/forward cache', async () => {
    const m = await openWithResults();
    window.dispatchEvent(new Event('pagehide'));
    expect(m.api.isOpen()).toBe(false);
    expect(m.input.getAttribute('aria-expanded')).toBe('false');
  });
});
