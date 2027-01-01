// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchEntry } from '../catalog/search';
import {
  ANNOUNCE_DELAY_MS,
  optionId,
  type SearchPanelCopy,
} from './search-box';
import { initSearchPanel, type SearchPanel } from './search-panel';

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
