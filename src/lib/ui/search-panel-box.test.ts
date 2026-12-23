// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchEntry } from '../catalog/search';
import {
  ANNOUNCE_DELAY_MS,
  attachDisclosure,
  buildOption,
  initSearchBox,
  initSearchBoxes,
  optionId,
  prefixedOptionId,
  SEARCH_REPORT_DELAY_MS,
  type SearchBox,
  type SearchBoxChange,
  type SearchPanel,
  type SearchPanelCopy,
  searchIds,
  searchPageUrl,
  searchResultsUrl,
  sharedIndexLoader,
} from './search-panel';

const makeCopy = (): SearchPanelCopy => ({
  openLabel: 'Abrir',
  closeLabel: 'Cerrar',
  emptyText: 'Nada para «{q}».',
  resultCount: { one: '{n} resultado', many: '{n} resultados' },
  viewAllLabel: 'Ver todos ({n})',
  minCharsHint: 'Escribe {min} letras',
  fromLabel: 'Desde',
});

const makeEntry = (title: string): SearchEntry => ({
  handle: title.toLowerCase().replace(/ /g, '-'),
  title,
  brand: null,
  categories: [],
  tags: [],
  price: '$10.00',
  priceIsFrom: false,
  url: `/producto/${title.toLowerCase().replace(/ /g, '-')}/`,
  image: null,
});

/** Nine products that match "whey". */
const wheys = (): SearchEntry[] =>
  Array.from({ length: 9 }, (_, i) => makeEntry(`Whey ${i + 1}`));

type FetchMock = ReturnType<typeof vi.fn<typeof fetch>>;

const fakeFetch = (entries: SearchEntry[] = wheys()): FetchMock =>
  vi.fn<typeof fetch>(
    async () =>
      ({ ok: true, json: async () => ({ entries }) }) as unknown as Response,
  );

const field = (prefix: string): string => `
  <input id="${prefix}-input" data-search-input role="combobox" aria-expanded="false" aria-controls="${prefix}-listbox" />
  <button type="button" data-search-clear hidden>x</button>`;

const body = (prefix: string): string => `
  <div data-search-idle>
    <button type="button" data-search-term="proteína">proteína</button>
    <a href="/tienda/proteinas/">Proteínas</a>
  </div>
  <p data-search-hint hidden></p>
  <p data-search-empty hidden></p>
  <div data-search-results hidden>
    <p data-search-count></p>
    <a data-search-view-top href="/tienda/" hidden>Ver todos</a>
    <ul id="${prefix}-listbox" role="listbox" data-search-list></ul>
    <a data-search-view-all href="/tienda/" hidden>Ver todos</a>
  </div>
  <template data-search-option>
    <li role="option" aria-selected="false">
      <a href="/" tabindex="-1"><span><img alt="" /></span>
        <span data-brand></span><span data-title></span>
        <span data-from></span><span data-price></span></a>
    </li>
  </template>`;

const copyAttribute = (): string =>
  JSON.stringify(makeCopy()).replaceAll('"', '&quot;');

const inlineHtml = (prefix: string): string => `
<div id="${prefix}-root" data-search-panel data-mode="inline" data-id-prefix="${prefix}" data-copy="${copyAttribute()}">
  ${field(prefix)}
  <p id="${prefix}-live" data-search-live role="status"></p>
  <div id="${prefix}-panel" data-search-popover hidden>${body(prefix)}</div>
</div>`;

const dropdownHtml = (prefix: string): string => `
<button id="${prefix}-button" type="button" aria-controls="${prefix}-panel" aria-expanded="false" aria-label="Abrir"></button>
<div id="${prefix}-panel" data-search-panel data-mode="dropdown" data-id-prefix="${prefix}" data-copy="${copyAttribute()}" hidden>
  ${field(prefix)}
  <p id="${prefix}-live" data-search-live role="status"></p>
  ${body(prefix)}
</div>`;

const OTHER = '<button id="other" type="button">otro</button>';

const el = <T extends HTMLElement>(id: string): T => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`missing #${id}`);
  return found as T;
};

const settle = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(0);
};

const focusOut = (from: Element, to: Element | null): void => {
  from.dispatchEvent(
    new FocusEvent('focusout', { bubbles: true, relatedTarget: to }),
  );
};

const pointerDown = (target: Element): void => {
  target.dispatchEvent(new Event('pointerdown', { bubbles: true }));
};

const press = (key: string, target: EventTarget): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
};

const typeInto = (input: HTMLInputElement, text: string): void => {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

const titles = (root: ParentNode): string[] =>
  Array.from(root.querySelectorAll('[role="option"] [data-title]')).map(
    (node) => node.textContent ?? '',
  );

const cleanup: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  for (const undo of cleanup.splice(0)) undo();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

/** An inline box in the page, with its fake index. */
function mountInline(
  prefix = 'shop-search',
  fetchFn: FetchMock = fakeFetch(),
): {
  box: SearchBox;
  root: HTMLElement;
  input: HTMLInputElement;
  popover: HTMLElement;
  fetchFn: FetchMock;
  navigate: ReturnType<typeof vi.fn<(url: string) => void>>;
} {
  document.body.innerHTML = inlineHtml(prefix) + OTHER;
  const navigate = vi.fn<(url: string) => void>();
  const root = el(`${prefix}-root`);
  const box = initSearchBox({
    root,
    idPrefix: prefix,
    copy: makeCopy(),
    mode: 'inline',
    fetchFn,
    navigate,
  });
  cleanup.push(box.destroy);
  return {
    box,
    root,
    input: el<HTMLInputElement>(`${prefix}-input`),
    popover: el(`${prefix}-panel`),
    fetchFn,
    navigate,
  };
}

describe('the ids of a box', () => {
  it('starts every id with the prefix', () => {
    expect(searchIds('shop-search')).toEqual({
      panel: 'shop-search-panel',
      input: 'shop-search-input',
      listbox: 'shop-search-listbox',
      live: 'shop-search-live',
    });
    expect(searchIds('search').input).toBe('search-input');
  });

  it('numbers the options after the prefix, and the header panel keeps "search"', () => {
    expect(prefixedOptionId('shop-search', 4)).toBe('shop-search-option-4');
    expect(prefixedOptionId('x', 0)).toBe('x-option-0');
    expect(optionId(4)).toBe('search-option-4');
  });
});

describe('where the full results are', () => {
  it('is one address, trimmed and encoded, that the search page link and Enter share', () => {
    expect(searchResultsUrl('  whey protein ')).toBe(
      '/buscar/?q=whey%20protein',
    );
    expect(searchPageUrl('whey')).toBe(searchResultsUrl('whey'));
    expect(searchPageUrl('w')).toBeNull();
  });
});

describe('buildOption: the id prefix', () => {
  const template = (): HTMLTemplateElement => {
    document.body.innerHTML = body('x');
    return document.querySelector('template') as HTMLTemplateElement;
  };

  it('puts the prefix in the row id', () => {
    expect(
      buildOption(template(), makeEntry('Whey'), 2, 'Desde', 'shop-search').id,
    ).toBe('shop-search-option-2');
  });

  it('uses "search" without a prefix', () => {
    expect(buildOption(template(), makeEntry('Whey'), 2, 'Desde').id).toBe(
      'search-option-2',
    );
  });
});

describe('sharedIndexLoader', () => {
  it('gives the same loader for the same address and fetch, and fetches once', async () => {
    const fetchFn = fakeFetch();
    const first = sharedIndexLoader('/shared-a.json', fetchFn);
    const second = sharedIndexLoader('/shared-a.json', fetchFn);
    expect(second).toBe(first);
    const [a, b] = await Promise.all([first(), second()]);
    expect(a).toBe(b);
    expect(a).toHaveLength(9);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/shared-a.json');
  });

  it('gives another loader for another address', async () => {
    const fetchFn = fakeFetch();
    const first = sharedIndexLoader('/shared-b.json', fetchFn);
    const other = sharedIndexLoader('/shared-c.json', fetchFn);
    expect(other).not.toBe(first);
    await first();
    await other();
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn).toHaveBeenNthCalledWith(1, '/shared-b.json');
    expect(fetchFn).toHaveBeenNthCalledWith(2, '/shared-c.json');
  });

  it('gives a fresh loader when the fetch is another one', async () => {
    const one = fakeFetch();
    const two = fakeFetch();
    const first = sharedIndexLoader('/shared-d.json', one);
    const second = sharedIndexLoader('/shared-d.json', two);
    expect(second).not.toBe(first);
    await second();
    expect(one).not.toHaveBeenCalled();
    expect(two).toHaveBeenCalledTimes(1);
  });

  it('does not keep a failed load', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce({ ok: false } as Response)
      .mockResolvedValue({
        ok: true,
        json: async () => ({ entries: wheys() }),
      } as unknown as Response);
    const load = sharedIndexLoader('/shared-e.json', fetchFn);
    expect(await load()).toBeNull();
    expect(await sharedIndexLoader('/shared-e.json', fetchFn)()).toHaveLength(
      9,
    );
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('uses the global fetch by default', async () => {
    const fetchFn = fakeFetch([makeEntry('Whey')]);
    vi.stubGlobal('fetch', fetchFn);
    const loaded = await sharedIndexLoader('/shared-f.json')();
    expect(loaded).toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledWith('/shared-f.json');
    expect(sharedIndexLoader('/shared-f.json')).toBe(
      sharedIndexLoader('/shared-f.json', fetchFn),
    );
  });
});

describe('an inline box', () => {
  it('starts closed, with the field on the page and the popover hidden', () => {
    const m = mountInline();
    expect(m.box.isOpen()).toBe(false);
    expect(m.popover.hidden).toBe(true);
    expect(m.input.hidden).toBe(false);
    expect(m.box.root).toBe(m.root);
    expect(m.fetchFn).not.toHaveBeenCalled();
  });

  it('opens when the field takes focus, and loads the index once', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    expect(m.box.isOpen()).toBe(true);
    expect(m.popover.hidden).toBe(false);
    expect(
      m.root.querySelector<HTMLElement>('[data-search-idle]')?.hidden,
    ).toBe(false);
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
    expect(m.fetchFn).toHaveBeenCalledWith('/search-index.json');
    m.input.blur();
    m.input.focus();
    await settle();
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
  });

  it('opens when text is typed, and lists the matches', async () => {
    const m = mountInline();
    typeInto(m.input, 'whey');
    await settle();
    expect(m.box.isOpen()).toBe(true);
    expect(m.popover.hidden).toBe(false);
    expect(titles(m.root)).toEqual([
      'Whey 1',
      'Whey 2',
      'Whey 3',
      'Whey 4',
      'Whey 5',
      'Whey 6',
    ]);
    expect(
      m.root.querySelector('[data-search-view-all]')?.getAttribute('href'),
    ).toBe('/buscar/?q=whey');
  });

  it('opens again on a click of the field after it was closed', () => {
    const m = mountInline();
    m.box.open();
    m.box.close();
    expect(m.box.isOpen()).toBe(false);
    m.input.click();
    expect(m.box.isOpen()).toBe(true);
  });

  it('opens and closes through the api, and a second call changes nothing', () => {
    const m = mountInline();
    const changes: SearchBoxChange[] = [];
    m.box.subscribe((change) => changes.push(change));
    m.box.open();
    m.box.open();
    m.box.close();
    m.box.close();
    expect(changes).toEqual([
      { open: true, restoreFocus: false },
      { open: false, restoreFocus: false },
    ]);
  });

  it('clears the text with the first Escape and closes with the second, focus staying in the field', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    typeInto(m.input, 'whey');
    const first = press('Escape', m.input);
    expect(first.defaultPrevented).toBe(true);
    expect(m.input.value).toBe('');
    expect(m.box.isOpen()).toBe(true);
    expect(m.popover.hidden).toBe(false);
    expect(document.activeElement).toBe(m.input);
    const second = press('Escape', m.input);
    expect(second.defaultPrevented).toBe(true);
    expect(m.box.isOpen()).toBe(false);
    expect(m.popover.hidden).toBe(true);
    expect(document.activeElement).toBe(m.input);
  });

  it('brings focus back to the field when Escape closes it from a chip, without opening it again', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    const chip = m.root.querySelector<HTMLElement>('[data-search-term]');
    chip?.focus();
    expect(document.activeElement).toBe(chip);
    press('Escape', chip as HTMLElement);
    expect(m.box.isOpen()).toBe(false);
    expect(m.popover.hidden).toBe(true);
    expect(document.activeElement).toBe(m.input);
  });

  it('ignores Escape while it is closed', () => {
    const m = mountInline();
    expect(press('Escape', document.body).defaultPrevented).toBe(false);
    expect(m.box.isOpen()).toBe(false);
  });

  it('closes on a press outside, and stays open on a press inside', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    pointerDown(m.input);
    pointerDown(m.root.querySelector('[data-search-term]') as Element);
    pointerDown(m.popover);
    expect(m.box.isOpen()).toBe(true);
    pointerDown(el('other'));
    expect(m.box.isOpen()).toBe(false);
    expect(m.popover.hidden).toBe(true);
  });

  it('ignores a press outside while it is closed', () => {
    const m = mountInline();
    pointerDown(el('other'));
    expect(m.box.isOpen()).toBe(false);
  });

  it('closes when focus moves outside, and stays open when it moves inside or to nothing', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    const chip = m.root.querySelector('[data-search-term]') as Element;
    focusOut(m.input, chip);
    focusOut(chip, m.input);
    focusOut(m.input, null);
    expect(m.box.isOpen()).toBe(true);
    focusOut(m.input, el('other'));
    expect(m.box.isOpen()).toBe(false);
    focusOut(m.input, el('other'));
    expect(m.popover.hidden).toBe(true);
  });

  it('keeps the popover hidden, so out of the tab order, whenever it is closed', async () => {
    const m = mountInline();
    const hiddenWhileClosed = (): boolean =>
      m.popover.hidden &&
      m.popover.closest('[hidden]') === m.popover &&
      m.popover.contains(m.root.querySelector('[data-search-term]'));
    expect(hiddenWhileClosed()).toBe(true);
    m.input.focus();
    await settle();
    expect(m.popover.hidden).toBe(false);
    pointerDown(el('other'));
    expect(hiddenWhileClosed()).toBe(true);
  });

  it('goes to the full results on Enter with no option active, with the text trimmed', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    typeInto(m.input, ' whey ');
    const event = press('Enter', m.input);
    expect(event.defaultPrevented).toBe(true);
    expect(m.navigate).toHaveBeenCalledTimes(1);
    expect(m.navigate).toHaveBeenCalledWith('/buscar/?q=whey');
  });

  it('follows the active option on Enter, and names the active option with its prefix', async () => {
    const m = mountInline('shop-search');
    m.input.focus();
    await settle();
    typeInto(m.input, 'whey');
    press('ArrowDown', m.input);
    expect(m.input.getAttribute('aria-activedescendant')).toBe(
      'shop-search-option-0',
    );
    press('ArrowDown', m.input);
    expect(m.input.getAttribute('aria-activedescendant')).toBe(
      'shop-search-option-1',
    );
    expect(
      m.root
        .querySelector('#shop-search-option-1')
        ?.getAttribute('aria-selected'),
    ).toBe('true');
    press('Enter', m.input);
    expect(m.navigate).toHaveBeenCalledWith('/producto/whey-2/');
  });

  it('says the count in its own live region 300 ms after typing, and empties it when it closes', async () => {
    const m = mountInline();
    const live = el('shop-search-live');
    m.input.focus();
    await settle();
    typeInto(m.input, 'whey');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS - 1);
    expect(live.textContent).toBe('');
    await vi.advanceTimersByTimeAsync(1);
    expect(live.textContent).toBe('9 resultados');
    pointerDown(el('other'));
    expect(live.textContent).toBe('');
  });

  it('fills the field from a chip and searches', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    (m.root.querySelector('[data-search-term]') as HTMLElement).click();
    expect(m.input.value).toBe('proteína');
    expect(document.activeElement).toBe(m.input);
  });

  it('stops reacting after destroy', () => {
    const m = mountInline();
    m.box.destroy();
    m.input.focus();
    typeInto(m.input, 'whey');
    m.input.click();
    expect(m.box.isOpen()).toBe(false);
    expect(m.fetchFn).not.toHaveBeenCalled();
  });

  it('stops closing on a focus change after destroy', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    m.box.destroy();
    focusOut(m.input, el('other'));
    expect(m.box.isOpen()).toBe(true);
  });

  it('leaves focus where it moves when focus goes outside, and does not bring it back to the field', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    const other = el('other');
    other.focus();
    focusOut(m.input, other);
    expect(m.box.isOpen()).toBe(false);
    expect(document.activeElement).toBe(other);
  });

  it('opens again on a click of the field after Escape gave focus back to it from a chip', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    const chip = m.root.querySelector<HTMLElement>('[data-search-term]');
    chip?.focus();
    press('Escape', chip as HTMLElement);
    expect(m.box.isOpen()).toBe(false);
    m.input.click();
    expect(m.box.isOpen()).toBe(true);
  });

  it('names the popover when it is missing', () => {
    document.body.innerHTML = '<div id="r"><input data-search-input /></div>';
    expect(() =>
      initSearchBox({
        root: el('r'),
        idPrefix: 'x',
        copy: makeCopy(),
        mode: 'inline',
      }),
    ).toThrow('Search panel: missing [data-search-popover]');
  });

  it('navigates with the page by default', async () => {
    document.body.innerHTML = inlineHtml('shop-search');
    const assign = vi.fn();
    const original = Object.getOwnPropertyDescriptor(window, 'location');
    Object.defineProperty(window, 'location', {
      value: { assign },
      configurable: true,
    });
    const box = initSearchBox({
      root: el('shop-search-root'),
      idPrefix: 'shop-search',
      copy: makeCopy(),
      mode: 'inline',
      fetchFn: fakeFetch(),
    });
    try {
      typeInto(el<HTMLInputElement>('shop-search-input'), 'whey');
      press('Enter', el('shop-search-input'));
      expect(assign).toHaveBeenCalledWith('/buscar/?q=whey');
    } finally {
      box.destroy();
      if (original) Object.defineProperty(window, 'location', original);
    }
  });
});

describe('a dropdown box', () => {
  function mountDropdown(prefix = 'header-search'): {
    box: SearchBox;
    panel: HTMLElement;
    input: HTMLInputElement;
  } {
    document.body.innerHTML = dropdownHtml(prefix) + OTHER;
    const panel = el(`${prefix}-panel`);
    const box = initSearchBox({
      root: panel,
      idPrefix: prefix,
      copy: makeCopy(),
      fetchFn: fakeFetch(),
    });
    cleanup.push(box.destroy);
    return { box, panel, input: el<HTMLInputElement>(`${prefix}-input`) };
  }

  it('does not open or close by itself: no focus, no press, no focus change does anything', async () => {
    const m = mountDropdown();
    m.input.focus();
    m.input.click();
    typeInto(m.input, 'whey');
    expect(m.box.isOpen()).toBe(false);
    m.box.open();
    pointerDown(el('other'));
    focusOut(m.input, el('other'));
    expect(m.box.isOpen()).toBe(true);
    expect(m.panel.hidden).toBe(false);
  });

  it('closes with Escape and tells its listeners to restore focus', async () => {
    const m = mountDropdown();
    const changes: SearchBoxChange[] = [];
    m.box.subscribe((change) => changes.push(change));
    m.box.open();
    press('Escape', m.input);
    expect(changes).toEqual([
      { open: true, restoreFocus: false },
      { open: false, restoreFocus: true },
    ]);
    expect(document.activeElement).toBe(m.input);
  });

  it('stops telling every listener once destroyed', () => {
    const m = mountDropdown();
    const listener = vi.fn();
    m.box.subscribe(listener);
    m.box.destroy();
    m.box.open();
    expect(listener).not.toHaveBeenCalled();
  });

  it('stops telling a listener that unsubscribed', () => {
    const m = mountDropdown();
    const listener = vi.fn();
    const unsubscribe = m.box.subscribe(listener);
    unsubscribe();
    m.box.open();
    expect(listener).not.toHaveBeenCalled();
  });

  it('puts focus in the field with focus()', () => {
    const m = mountDropdown();
    m.box.focus();
    expect(document.activeElement).toBe(m.input);
  });

  it('loads the index on preload, without opening or rendering', async () => {
    document.body.innerHTML = dropdownHtml('header-search');
    const fetchFn = fakeFetch();
    const box = initSearchBox({
      root: el('header-search-panel'),
      idPrefix: 'header-search',
      copy: makeCopy(),
      fetchFn,
    });
    cleanup.push(box.destroy);
    el<HTMLInputElement>('header-search-input').value = 'whey';
    box.preload();
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(box.isOpen()).toBe(false);
    expect(titles(document.body)).toEqual([]);
  });
});

describe('attachDisclosure', () => {
  function mountDisclosure(): {
    box: SearchBox;
    button: HTMLElement;
    input: HTMLInputElement;
    panel: HTMLElement;
    detach: () => void;
    fetchFn: FetchMock;
  } {
    document.body.innerHTML = dropdownHtml('header-search') + OTHER;
    const fetchFn = fakeFetch();
    const panel = el('header-search-panel');
    const box = initSearchBox({
      root: panel,
      idPrefix: 'header-search',
      copy: makeCopy(),
      fetchFn,
    });
    const button = el('header-search-button');
    const detach = attachDisclosure(button, box, makeCopy());
    cleanup.push(detach, box.destroy);
    return {
      box,
      button,
      input: el<HTMLInputElement>('header-search-input'),
      panel,
      detach,
      fetchFn,
    };
  }

  it('toggles the box with the button, and the button says what it will do', () => {
    const m = mountDisclosure();
    m.button.click();
    expect(m.box.isOpen()).toBe(true);
    expect(m.panel.hidden).toBe(false);
    expect(m.button.getAttribute('aria-expanded')).toBe('true');
    expect(m.button.getAttribute('aria-label')).toBe('Cerrar');
    expect(document.activeElement).toBe(m.input);
    m.button.click();
    expect(m.box.isOpen()).toBe(false);
    expect(m.button.getAttribute('aria-expanded')).toBe('false');
    expect(m.button.getAttribute('aria-label')).toBe('Abrir');
    expect(document.activeElement).toBe(m.button);
  });

  it('follows the box when it opens and closes without the button', () => {
    const m = mountDisclosure();
    m.box.open();
    expect(m.button.getAttribute('aria-expanded')).toBe('true');
    expect(m.button.getAttribute('aria-label')).toBe('Cerrar');
    m.box.close(false);
    expect(m.button.getAttribute('aria-expanded')).toBe('false');
    expect(m.button.getAttribute('aria-label')).toBe('Abrir');
    expect(document.activeElement).not.toBe(m.button);
  });

  it('gives focus to the button when the box closes asking for it, and only then', () => {
    const m = mountDisclosure();
    m.box.open();
    m.box.close(true);
    expect(document.activeElement).toBe(m.button);
    m.box.open();
    expect(document.activeElement).toBe(m.input);
    m.box.close(false);
    expect(document.activeElement).not.toBe(m.button);
  });

  it('gives focus to the button when Escape closes an empty box', () => {
    const m = mountDisclosure();
    m.button.click();
    press('Escape', m.input);
    expect(m.box.isOpen()).toBe(false);
    expect(document.activeElement).toBe(m.button);
  });

  it('closes on a press outside the box and the button, without taking focus', () => {
    const m = mountDisclosure();
    m.button.click();
    pointerDown(m.input);
    pointerDown(m.button);
    expect(m.box.isOpen()).toBe(true);
    pointerDown(el('other'));
    expect(m.box.isOpen()).toBe(false);
    expect(document.activeElement).not.toBe(m.button);
  });

  it('closes when focus leaves the box or the button, and stays open between them', () => {
    const m = mountDisclosure();
    m.button.click();
    focusOut(m.input, m.button);
    focusOut(m.button, m.input);
    focusOut(m.input, null);
    expect(m.box.isOpen()).toBe(true);
    focusOut(m.button, el('other'));
    expect(m.box.isOpen()).toBe(false);
    expect(document.activeElement).toBe(m.input);
    m.button.click();
    focusOut(m.input, el('other'));
    expect(m.box.isOpen()).toBe(false);
  });

  it('starts loading the index when the button is hovered or focused, once', async () => {
    const m = mountDisclosure();
    m.button.dispatchEvent(new Event('pointerenter'));
    m.button.dispatchEvent(new Event('focus'));
    await settle();
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
    expect(m.box.isOpen()).toBe(false);
    m.button.click();
    await settle();
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
  });

  it.each(['pointerenter', 'focus'])(
    'starts loading the index on %s of the button alone, without opening',
    async (eventName) => {
      const m = mountDisclosure();
      m.button.dispatchEvent(new Event(eventName));
      await settle();
      expect(m.fetchFn).toHaveBeenCalledTimes(1);
      expect(m.box.isOpen()).toBe(false);
    },
  );

  it('undoes everything when it is detached', () => {
    const m = mountDisclosure();
    m.detach();
    m.button.click();
    m.button.dispatchEvent(new Event('pointerenter'));
    m.button.dispatchEvent(new Event('focus'));
    expect(m.box.isOpen()).toBe(false);
    expect(m.fetchFn).not.toHaveBeenCalled();
    m.box.open();
    expect(m.button.getAttribute('aria-expanded')).toBe('false');
    pointerDown(el('other'));
    expect(m.box.isOpen()).toBe(true);
    focusOut(m.input, el('other'));
    expect(m.box.isOpen()).toBe(true);
  });
});

describe('two boxes on one page', () => {
  function mountBoth(): {
    header: SearchBox;
    inline: SearchBox;
    button: HTMLElement;
    headerInput: HTMLInputElement;
    inlineInput: HTMLInputElement;
    fetchFn: FetchMock;
  } {
    document.body.innerHTML =
      dropdownHtml('header-search') + inlineHtml('shop-search') + OTHER;
    const fetchFn = fakeFetch();
    const header = initSearchBox({
      root: el('header-search-panel'),
      idPrefix: 'header-search',
      copy: makeCopy(),
      fetchFn,
    });
    const inline = initSearchBox({
      root: el('shop-search-root'),
      idPrefix: 'shop-search',
      copy: makeCopy(),
      mode: 'inline',
      fetchFn,
    });
    const button = el('header-search-button');
    const detach = attachDisclosure(button, header, makeCopy());
    cleanup.push(detach, header.destroy, inline.destroy);
    return {
      header,
      inline,
      button,
      headerInput: el<HTMLInputElement>('header-search-input'),
      inlineInput: el<HTMLInputElement>('shop-search-input'),
      fetchFn,
    };
  }

  it('has no id twice, and each field points at its own list', async () => {
    const m = mountBoth();
    m.header.open();
    typeInto(m.headerInput, 'whey');
    await settle();
    typeInto(m.inlineInput, 'whey');
    await settle();
    const ids = Array.from(document.querySelectorAll('[id]')).map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(m.headerInput.getAttribute('aria-controls')).toBe(
      'header-search-listbox',
    );
    expect(m.inlineInput.getAttribute('aria-controls')).toBe(
      'shop-search-listbox',
    );
    expect(
      Array.from(
        el('header-search-listbox').querySelectorAll('[role="option"]'),
      ).map((n) => n.id),
    ).toEqual([0, 1, 2, 3, 4, 5].map((n) => `header-search-option-${n}`));
    expect(
      Array.from(
        el('shop-search-listbox').querySelectorAll('[role="option"]'),
      ).map((n) => n.id),
    ).toEqual([0, 1, 2, 3, 4, 5].map((n) => `shop-search-option-${n}`));
    press('ArrowDown', m.inlineInput);
    expect(m.inlineInput.getAttribute('aria-activedescendant')).toBe(
      'shop-search-option-0',
    );
    expect(m.headerInput.hasAttribute('aria-activedescendant')).toBe(false);
  });

  it('fetches the index once for both', async () => {
    const m = mountBoth();
    m.button.dispatchEvent(new Event('pointerenter'));
    m.inlineInput.focus();
    await settle();
    m.button.click();
    await settle();
    expect(m.fetchFn).toHaveBeenCalledTimes(1);
  });

  it('keeps the text and the rows of each box apart', async () => {
    const m = mountBoth();
    m.header.open();
    typeInto(m.headerInput, 'whey');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(el('header-search-live').textContent).toBe('9 resultados');
    typeInto(m.inlineInput, 'proteína');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(m.headerInput.value).toBe('whey');
    expect(m.inlineInput.value).toBe('proteína');
    expect(titles(el('header-search-panel'))).toHaveLength(6);
    expect(titles(el('shop-search-root'))).toEqual([]);
    expect(el('header-search-live').textContent).toBe('');
    expect(el('shop-search-live').textContent).toBe('Nada para «proteína».');
  });

  it('closes the inline box when the header panel opens', async () => {
    const m = mountBoth();
    m.inlineInput.focus();
    await settle();
    expect(m.inline.isOpen()).toBe(true);
    pointerDown(m.button);
    expect(m.inline.isOpen()).toBe(false);
    m.button.click();
    expect(m.header.isOpen()).toBe(true);
    expect(m.inline.isOpen()).toBe(false);
    expect(el('shop-search-panel').hidden).toBe(true);
  });

  it('closes the inline box when focus moves to the header field', async () => {
    const m = mountBoth();
    m.inlineInput.focus();
    await settle();
    m.header.open();
    focusOut(m.inlineInput, m.headerInput);
    expect(m.inline.isOpen()).toBe(false);
    expect(m.header.isOpen()).toBe(true);
  });

  it('closes the header panel when the inline field is pressed or focused', async () => {
    const m = mountBoth();
    m.button.click();
    await settle();
    expect(m.header.isOpen()).toBe(true);
    pointerDown(m.inlineInput);
    expect(m.header.isOpen()).toBe(false);
    m.inlineInput.focus();
    expect(m.inline.isOpen()).toBe(true);
    expect(m.button.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes the header panel when focus moves to the inline field', async () => {
    const m = mountBoth();
    m.button.click();
    await settle();
    focusOut(m.headerInput, m.inlineInput);
    expect(m.header.isOpen()).toBe(false);
  });
});

describe('initSearchBoxes', () => {
  const stubFetch = (): FetchMock => {
    const fetchFn = fakeFetch();
    vi.stubGlobal('fetch', fetchFn);
    return fetchFn;
  };

  it('starts the header panel with its button and an inline box, from the markup alone', async () => {
    const fetchFn = stubFetch();
    document.body.innerHTML =
      dropdownHtml('search') + inlineHtml('shop-search') + OTHER;
    const started = initSearchBoxes();
    cleanup.push(...started.map((s) => s.destroy));
    expect(started).toHaveLength(2);
    expect(el('search-panel').getAttribute('data-search-ready')).toBe('');
    expect(el('shop-search-root').getAttribute('data-search-ready')).toBe('');
    el('search-button').click();
    expect(el('search-panel').hidden).toBe(false);
    expect(el('search-button').getAttribute('aria-expanded')).toBe('true');
    el<HTMLInputElement>('shop-search-input').focus();
    await settle();
    expect(el('shop-search-panel').hidden).toBe(false);
    expect(el('search-panel').hidden).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/search-index.json');
  });

  it('uses the id prefix of the markup, and "search" when there is none', async () => {
    stubFetch();
    document.body.innerHTML = inlineHtml('shop-search');
    el('shop-search-root').removeAttribute('data-id-prefix');
    cleanup.push(...initSearchBoxes().map((s) => s.destroy));
    const input = el<HTMLInputElement>('shop-search-input');
    typeInto(input, 'whey');
    await settle();
    press('ArrowDown', input);
    expect(input.getAttribute('aria-activedescendant')).toBe('search-option-0');
  });

  it('reads the prefix from data-id-prefix', async () => {
    stubFetch();
    document.body.innerHTML = inlineHtml('zzz');
    cleanup.push(...initSearchBoxes().map((s) => s.destroy));
    const input = el<HTMLInputElement>('zzz-input');
    typeInto(input, 'whey');
    await settle();
    press('ArrowDown', input);
    expect(input.getAttribute('aria-activedescendant')).toBe('zzz-option-0');
  });

  it('treats a box with no mode as the header dropdown', () => {
    stubFetch();
    document.body.innerHTML = dropdownHtml('search');
    el('search-panel').removeAttribute('data-mode');
    const started = initSearchBoxes();
    cleanup.push(...started.map((s) => s.destroy));
    el('search-button').click();
    expect(el('search-panel').hidden).toBe(false);
  });

  it('skips a box whose copy is not valid, and a dropdown no button controls', () => {
    stubFetch();
    document.body.innerHTML =
      dropdownHtml('search') + inlineHtml('shop-search');
    el('shop-search-root').setAttribute('data-copy', 'not json');
    el('search-button').setAttribute('aria-controls', 'elsewhere');
    expect(initSearchBoxes()).toEqual([]);
  });

  it('marks a started box, and a second start leaves it with one set of listeners', () => {
    stubFetch();
    document.body.innerHTML =
      dropdownHtml('search') + inlineHtml('shop-search');
    const first = initSearchBoxes();
    cleanup.push(...first.map((s) => s.destroy));
    expect(first).toHaveLength(2);
    expect(el('search-panel').hasAttribute('data-search-ready')).toBe(true);
    expect(el('shop-search-root').hasAttribute('data-search-ready')).toBe(true);
    expect(initSearchBoxes()).toEqual([]);
    el('search-button').click();
    expect(el('search-panel').hidden).toBe(false);
    expect(first[0]?.isOpen()).toBe(true);
  });

  it('does not mark a box it could not start', () => {
    stubFetch();
    document.body.innerHTML = inlineHtml('shop-search');
    el('shop-search-root').setAttribute('data-copy', 'not json');
    expect(initSearchBoxes()).toEqual([]);
    expect(el('shop-search-root').hasAttribute('data-search-ready')).toBe(
      false,
    );
  });

  it('lets a destroyed box start again', () => {
    stubFetch();
    document.body.innerHTML = dropdownHtml('search');
    const [first] = initSearchBoxes() as [SearchPanel];
    first.destroy();
    expect(el('search-panel').hasAttribute('data-search-ready')).toBe(false);
    const again = initSearchBoxes();
    cleanup.push(...again.map((s) => s.destroy));
    expect(again).toHaveLength(1);
    el('search-button').click();
    expect(el('search-panel').hidden).toBe(false);
  });

  it('looks only in the scope it is given', () => {
    stubFetch();
    document.body.innerHTML = `${inlineHtml('shop-search')}<div id="scope"></div>`;
    expect(initSearchBoxes(el('scope'))).toEqual([]);
  });

  it('returns handles that open, close and destroy', () => {
    stubFetch();
    document.body.innerHTML = dropdownHtml('search');
    const [panel] = initSearchBoxes() as [SearchPanel];
    panel.open();
    expect(panel.isOpen()).toBe(true);
    panel.close(true);
    expect(panel.isOpen()).toBe(false);
    panel.destroy();
    el('search-button').click();
    expect(panel.isOpen()).toBe(false);
  });
});

describe('reporting the searches', () => {
  function mountReporting(): {
    input: HTMLInputElement;
    box: SearchBox;
    reported: string[];
    navigate: ReturnType<typeof vi.fn<(url: string) => void>>;
  } {
    document.body.innerHTML = inlineHtml('shop-search') + OTHER;
    const reported: string[] = [];
    const navigate = vi.fn<(url: string) => void>();
    const box = initSearchBox({
      root: el('shop-search-root'),
      idPrefix: 'shop-search',
      copy: makeCopy(),
      mode: 'inline',
      fetchFn: fakeFetch(),
      navigate,
      report: (query) => reported.push(query),
    });
    cleanup.push(box.destroy);
    return {
      input: el<HTMLInputElement>('shop-search-input'),
      box,
      reported,
      navigate,
    };
  }

  it('reports a text once it has stayed the same for the delay', () => {
    const m = mountReporting();
    typeInto(m.input, 'whey');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS - 1);
    expect(m.reported).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(m.reported).toEqual(['whey']);
  });

  it('reports only the text the visitor stopped on, not each keystroke', () => {
    const m = mountReporting();
    typeInto(m.input, 'wh');
    vi.advanceTimersByTime(500);
    typeInto(m.input, 'whey');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual(['whey']);
  });

  it('does not report a text that is too short, or one that was cleared', () => {
    const m = mountReporting();
    typeInto(m.input, 'w');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    typeInto(m.input, 'whey');
    typeInto(m.input, '');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual([]);
  });

  it('reports the text of a popular-term chip', () => {
    const m = mountReporting();
    m.box.open();
    const chip = document.querySelector<HTMLElement>('[data-search-term]');
    chip?.click();
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual([chip?.dataset.searchTerm]);
  });

  it('reports at once on Enter, before the page is left, and not again after the delay', () => {
    const m = mountReporting();
    typeInto(m.input, 'whey');
    press('Enter', m.input);
    expect(m.reported).toEqual(['whey']);
    expect(m.navigate).toHaveBeenCalledWith('/buscar/?q=whey');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual(['whey']);
  });

  it('reports at once on the link to all the results', async () => {
    const m = mountReporting();
    m.box.open();
    await settle();
    typeInto(m.input, 'whey');
    await settle();
    document
      .querySelector<HTMLElement>('[data-search-view-all]')
      ?.addEventListener('click', (e) => e.preventDefault());
    document.querySelector<HTMLElement>('[data-search-view-all]')?.click();
    expect(m.reported).toEqual(['whey']);
  });

  it('does not report after the box is destroyed', () => {
    const m = mountReporting();
    typeInto(m.input, 'whey');
    m.box.destroy();
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual([]);
  });

  it('sends the search to the analytics layer by default, which is a no-op while it is off', () => {
    document.body.innerHTML = inlineHtml('shop-search') + OTHER;
    const box = initSearchBox({
      root: el('shop-search-root'),
      idPrefix: 'shop-search',
      copy: makeCopy(),
      mode: 'inline',
      fetchFn: fakeFetch(),
    });
    cleanup.push(box.destroy);
    typeInto(el<HTMLInputElement>('shop-search-input'), 'whey');
    expect(() => vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS)).not.toThrow();
  });

  it('does not report a text that looks personal, after the delay', () => {
    const m = mountReporting();
    typeInto(m.input, 'juan@correo.ec');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    typeInto(m.input, '0986424406');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual([]);
  });

  it('does not report a text that looks personal on Enter, and still leaves for the results page', () => {
    const m = mountReporting();
    typeInto(m.input, 'whey 098-642-4406');
    press('Enter', m.input);
    expect(m.reported).toEqual([]);
    expect(m.navigate).toHaveBeenCalledWith('/buscar/?q=whey%20098-642-4406');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual([]);
  });

  it('searches a text that looks personal as before: the empty message and the announcement', async () => {
    const m = mountReporting();
    typeInto(m.input, '0986424406');
    await settle();
    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);
    expect(document.querySelector('[data-search-empty]')?.textContent).toBe(
      'Nada para «0986424406».',
    );
    expect(el('shop-search-live').textContent).toBe('Nada para «0986424406».');
    expect(m.reported).toEqual([]);
  });

  it('reports a valid search typed after one that looks personal', () => {
    const m = mountReporting();
    typeInto(m.input, 'juan@correo.ec');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    typeInto(m.input, 'whey');
    vi.advanceTimersByTime(SEARCH_REPORT_DELAY_MS);
    expect(m.reported).toEqual(['whey']);
  });
});

/** A page event as the browser sends it; `persisted` is true when the page comes back from the back/forward cache. */
function pageEvent(type: 'pagehide' | 'pageshow', persisted = false): void {
  const event = new Event(type);
  Object.defineProperty(event, 'persisted', { value: persisted });
  window.dispatchEvent(event);
}

/** A header panel: a dropdown box whose disclosure is the header button. */
function mountHeaderPanel(navigate = vi.fn<(url: string) => void>()): {
  box: SearchBox;
  button: HTMLElement;
  input: HTMLInputElement;
  panel: HTMLElement;
} {
  document.body.innerHTML = dropdownHtml('header-search') + OTHER;
  const panel = el('header-search-panel');
  const box = initSearchBox({
    root: panel,
    idPrefix: 'header-search',
    copy: makeCopy(),
    fetchFn: fakeFetch(),
    navigate,
  });
  const button = el('header-search-button');
  const detach = attachDisclosure(button, box, makeCopy());
  cleanup.push(detach, box.destroy);
  return {
    box,
    button,
    input: el<HTMLInputElement>('header-search-input'),
    panel,
  };
}

describe('leaving the page for the back/forward cache', () => {
  it('closes an inline box on pagehide and leaves focus in the field', async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    expect(m.box.isOpen()).toBe(true);
    pageEvent('pagehide');
    expect(m.box.isOpen()).toBe(false);
    expect(m.popover.hidden).toBe(true);
    expect(document.activeElement).toBe(m.input);
  });

  it('closes a header panel on pagehide and does not send focus back to its button', () => {
    const m = mountHeaderPanel();
    m.button.click();
    expect(m.box.isOpen()).toBe(true);
    pageEvent('pagehide');
    expect(m.box.isOpen()).toBe(false);
    expect(m.panel.hidden).toBe(true);
    expect(m.button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(m.input);
  });

  it('closes a header panel on a pageshow that comes back from the cache, and not on a page loaded again', () => {
    const m = mountHeaderPanel();
    m.button.click();
    pageEvent('pageshow', false);
    expect(m.box.isOpen()).toBe(true);
    pageEvent('pageshow', true);
    expect(m.box.isOpen()).toBe(false);
    expect(m.panel.hidden).toBe(true);
  });

  it('stops listening to the page once the box is destroyed', () => {
    const m = mountHeaderPanel();
    m.box.destroy();
    m.box.open();
    pageEvent('pagehide');
    pageEvent('pageshow', true);
    expect(m.box.isOpen()).toBe(true);
  });
});

/** An open field with its results possible: the inline bar opened by focus, the header panel opened by its button. */
interface OpenedField {
  box: SearchBox;
  input: HTMLInputElement;
  root: HTMLElement;
  navigate: ReturnType<typeof vi.fn<(url: string) => void>>;
}

const openedFields: Record<'inline' | 'header', () => Promise<OpenedField>> = {
  inline: async () => {
    const m = mountInline();
    m.input.focus();
    await settle();
    return { box: m.box, input: m.input, root: m.root, navigate: m.navigate };
  },
  header: async () => {
    const navigate = vi.fn<(url: string) => void>();
    const m = mountHeaderPanel(navigate);
    m.button.click();
    await settle();
    return { box: m.box, input: m.input, root: m.panel, navigate };
  },
};

describe.each(['inline', 'header'] as const)(
  'the field of the %s box says "false" once the results are closed',
  (mode) => {
    const open = openedFields[mode];

    it('says "true" while it is open, whatever the text', async () => {
      const f = await open();
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
      typeInto(f.input, 'whey');
      await settle();
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
      typeInto(f.input, 'w');
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
    });

    it('after Escape closes it with no text', async () => {
      const f = await open();
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
      press('Escape', f.input);
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('after the second Escape, which clears the text first', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      press('Escape', f.input);
      expect(f.input.value).toBe('');
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
      press('Escape', f.input);
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('after focus moves to an element outside it', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
      focusOut(f.input, el('other'));
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('after a press outside it', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
      pointerDown(el('other'));
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('after Enter chooses the active result', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      press('ArrowDown', f.input);
      press('Enter', f.input);
      expect(f.navigate).toHaveBeenCalledWith('/producto/whey-1/');
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('after a click chooses a result', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      const result =
        f.root.querySelector<HTMLAnchorElement>('[role="option"] a');
      result?.addEventListener('click', (event) => event.preventDefault());
      result?.click();
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('after the link to all the results is followed', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      const viewAll = f.root.querySelector<HTMLAnchorElement>(
        '[data-search-view-all]',
      );
      viewAll?.addEventListener('click', (event) => event.preventDefault());
      viewAll?.click();
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    const linkIn = (root: HTMLElement, selector: string): HTMLAnchorElement => {
      const found = root.querySelector<HTMLAnchorElement>(selector);
      if (found === null) throw new Error(`missing ${selector}`);
      return found;
    };

    it('after a middle click on a result, which the browser opens in a background tab', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      const event = new MouseEvent('auxclick', {
        button: 1,
        bubbles: true,
        cancelable: true,
      });
      linkIn(f.root, '[role="option"] a').dispatchEvent(event);
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
      expect(event.defaultPrevented).toBe(false);
      expect(f.navigate).not.toHaveBeenCalled();
    });

    it('after a middle click on the link to all the results, which the browser opens', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      const event = new MouseEvent('auxclick', {
        button: 1,
        bubbles: true,
        cancelable: true,
      });
      linkIn(f.root, '[data-search-view-all]').dispatchEvent(event);
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
      expect(event.defaultPrevented).toBe(false);
      expect(f.navigate).not.toHaveBeenCalled();
    });

    it.each(['ctrlKey', 'metaKey'] as const)(
      'after a click with %s on a result, which the browser opens',
      async (modifier) => {
        const f = await open();
        typeInto(f.input, 'whey');
        await settle();
        const init: MouseEventInit = {
          bubbles: true,
          cancelable: true,
          [modifier]: true,
        };
        const event = new MouseEvent('click', init);
        linkIn(f.root, '[role="option"] a').dispatchEvent(event);
        expect(f.box.isOpen()).toBe(false);
        expect(f.input.getAttribute('aria-expanded')).toBe('false');
        expect(event.defaultPrevented).toBe(false);
        expect(f.navigate).not.toHaveBeenCalled();
      },
    );

    it('keeps the popover open on a right click, which only opens the menu', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      for (const selector of ['[role="option"] a', '[data-search-view-all]']) {
        const event = new MouseEvent('auxclick', {
          button: 2,
          bubbles: true,
          cancelable: true,
        });
        linkIn(f.root, selector).dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
      }
      expect(f.box.isOpen()).toBe(true);
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
      expect(f.navigate).not.toHaveBeenCalled();
    });

    it('after the page is left for the back/forward cache', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      pageEvent('pagehide');
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('after a page comes back from the back/forward cache', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      pageEvent('pageshow', true);
      expect(f.box.isOpen()).toBe(false);
      expect(f.input.getAttribute('aria-expanded')).toBe('false');
    });

    it('stays "true" on a pageshow of a page that was loaded again', async () => {
      const f = await open();
      typeInto(f.input, 'whey');
      await settle();
      pageEvent('pageshow', false);
      expect(f.box.isOpen()).toBe(true);
      expect(f.input.getAttribute('aria-expanded')).toBe('true');
    });
  },
);
