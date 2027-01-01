// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  prepareSearch,
  SEARCH_MAX_RESULTS,
  type SearchEntry,
} from '../catalog/search';
import type { Settings } from '../settings/schema';
import {
  announcement,
  buildOption,
  createSearchReporter,
  emptyMessage,
  enterTarget,
  escapeAction,
  hasMoreResults,
  isOutside,
  minCharsMessage,
  nextActiveIndex,
  optionId,
  type PanelView,
  panelCopy,
  panelView,
  parseCopy,
  resultCountText,
  SEARCH_REPORT_DELAY_MS,
  type SearchPanelCopy,
  searchPageUrl,
  showsChips,
  viewAllText,
} from './search-box';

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
      ariaClear: 'cl',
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
