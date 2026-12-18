// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type IntersectionObserverFactory,
  initReveal,
  REVEAL_FLAG_CLASS,
  REVEAL_FLAG_TIMEOUT_MS,
  REVEAL_MAX_STEPS,
  REVEAL_PENDING,
  REVEAL_PREHIDE_SCRIPT,
  REVEAL_SHOWN,
  REVEAL_STEP_MS,
} from './reveal';

type Callback = (entries: IntersectionObserverEntry[]) => void;

/** A fake observer that keeps its callback and records what the reveal does to it. */
function fakeObserver() {
  const state: {
    constructed: number;
    callback: Callback | undefined;
    options: IntersectionObserverInit | undefined;
    observed: Element[];
    unobserved: Element[];
    disconnected: number;
  } = {
    constructed: 0,
    callback: undefined,
    options: undefined,
    observed: [],
    unobserved: [],
    disconnected: 0,
  };
  const Observer = class {
    constructor(callback: Callback, options?: IntersectionObserverInit) {
      state.constructed += 1;
      state.callback = callback;
      state.options = options;
    }
    observe(target: Element) {
      state.observed.push(target);
    }
    unobserve(target: Element) {
      state.unobserved.push(target);
    }
    disconnect() {
      state.disconnected += 1;
    }
  } as unknown as IntersectionObserverFactory;
  return { Observer, state };
}

/** An entry for a target; a target that is not intersecting sits below the screen unless `top` says otherwise. */
function entry(
  target: Element,
  isIntersecting: boolean,
  top = 800,
): IntersectionObserverEntry {
  return {
    target,
    isIntersecting,
    boundingClientRect: { top } as DOMRectReadOnly,
  } as IntersectionObserverEntry;
}

/** A root holding `count` sections marked with data-reveal. */
function markedRoot(count: number): {
  root: HTMLElement;
  items: HTMLElement[];
} {
  const root = document.createElement('div');
  const items = Array.from({ length: count }, () => {
    const item = document.createElement('section');
    item.setAttribute('data-reveal', '');
    return item;
  });
  root.append(...items);
  return { root, items };
}

function delayOf(element: HTMLElement): string {
  return element.style.getPropertyValue('--reveal-delay');
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('initReveal', () => {
  it('marks every target pending and observes each one, in document order', () => {
    const root = document.createElement('div');
    const first = document.createElement('section');
    first.setAttribute('data-reveal', '');
    const second = document.createElement('section');
    second.setAttribute('data-reveal', '');
    const other = document.createElement('div');
    root.append(first, other, second);
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });

    expect(state.constructed).toBe(1);
    expect(state.options).toEqual({
      threshold: 0,
      rootMargin: '0px 0px -10% 0px',
    });
    expect(state.observed).toEqual([first, second]);
    expect(first.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    expect(second.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    expect(other.hasAttribute('data-reveal')).toBe(false);
    expect(state.unobserved).toEqual([]);
    expect(state.disconnected).toBe(0);
  });

  it('marks and observes the direct children of a group, and nothing deeper', () => {
    const root = document.createElement('div');
    const group = document.createElement('ul');
    group.setAttribute('data-reveal-group', '');
    const first = document.createElement('li');
    const second = document.createElement('li');
    const nested = document.createElement('span');
    first.append(nested);
    group.append(first, second);
    root.append(group);
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });

    expect(state.observed).toEqual([first, second]);
    expect(first.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    expect(second.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    expect(group.hasAttribute('data-reveal')).toBe(false);
    expect(nested.hasAttribute('data-reveal')).toBe(false);
  });

  it('shows a target once when it intersects and ignores reports for it afterwards', () => {
    const { root, items } = markedRoot(1);
    const [target] = items as [HTMLElement];
    const { Observer, state } = fakeObserver();
    initReveal({ root, Observer, reducedMotion: false });

    state.callback?.([entry(target, false)]);
    expect(target.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    expect(state.unobserved).toEqual([]);

    state.callback?.([entry(target, true)]);
    expect(target.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(state.unobserved).toEqual([target]);
    expect(state.disconnected).toBe(1);

    state.callback?.([entry(target, true)]);
    expect(state.unobserved).toEqual([target]);
    expect(state.disconnected).toBe(1);
  });

  it('disconnects only after the last observed target is shown', () => {
    const { root, items } = markedRoot(2);
    const [first, second] = items as [HTMLElement, HTMLElement];
    const { Observer, state } = fakeObserver();
    initReveal({ root, Observer, reducedMotion: false });

    state.callback?.([entry(first, true)]);
    expect(first.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(second.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    expect(state.disconnected).toBe(0);

    state.callback?.([entry(second, true)]);
    expect(second.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(state.unobserved).toEqual([first, second]);
    expect(state.disconnected).toBe(1);
  });

  it('starts targets that arrive together one step apart, in document order', () => {
    const { root, items } = markedRoot(4);
    const { Observer, state } = fakeObserver();
    initReveal({ root, Observer, reducedMotion: false });

    // Reported out of order: the delays still follow the page.
    const [a, b, c, d] = items as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    state.callback?.([entry(c, true), entry(a, true), entry(d, true)]);

    expect(delayOf(a)).toBe('0ms');
    expect(delayOf(c)).toBe(`${REVEAL_STEP_MS}ms`);
    expect(delayOf(d)).toBe(`${2 * REVEAL_STEP_MS}ms`);
    expect(delayOf(b)).toBe('');
    expect(b.getAttribute('data-reveal')).toBe(REVEAL_PENDING);

    state.callback?.([entry(b, true)]);
    expect(delayOf(b)).toBe('0ms');
  });

  it('uses 70 ms steps and stops growing after five', () => {
    expect(REVEAL_STEP_MS).toBe(70);
    expect(REVEAL_MAX_STEPS).toBe(5);
    const { root, items } = markedRoot(8);
    const { Observer, state } = fakeObserver();
    initReveal({ root, Observer, reducedMotion: false });

    state.callback?.(items.map((item) => entry(item, true)));

    expect(items.map(delayOf)).toEqual([
      '0ms',
      '70ms',
      '140ms',
      '210ms',
      '280ms',
      '350ms',
      '350ms',
      '350ms',
    ]);
    expect(items.map((item) => item.getAttribute('data-reveal'))).toEqual(
      items.map(() => REVEAL_SHOWN),
    );
  });

  it('staggers the children of a group that enters the screen', () => {
    const root = document.createElement('div');
    const group = document.createElement('ul');
    group.setAttribute('data-reveal-group', '');
    const cards = Array.from({ length: 3 }, () => document.createElement('li'));
    group.append(...cards);
    root.append(group);
    const { Observer, state } = fakeObserver();
    initReveal({ root, Observer, reducedMotion: false });

    state.callback?.(cards.map((card) => entry(card, true)));

    expect(cards.map(delayOf)).toEqual(['0ms', '70ms', '140ms']);
    expect(cards.map((card) => card.getAttribute('data-reveal'))).toEqual([
      REVEAL_SHOWN,
      REVEAL_SHOWN,
      REVEAL_SHOWN,
    ]);
  });

  it('shows a target above the screen at once and without taking a step', () => {
    const { root, items } = markedRoot(2);
    const [above, visible] = items as [HTMLElement, HTMLElement];
    const { Observer, state } = fakeObserver();
    initReveal({ root, Observer, reducedMotion: false });

    state.callback?.([entry(above, false, -1), entry(visible, true)]);

    expect(above.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(delayOf(above)).toBe('0ms');
    expect(visible.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(delayOf(visible)).toBe('0ms');
    expect(state.unobserved).toEqual([above, visible]);
    expect(state.disconnected).toBe(1);
  });

  it('keeps a target at the top edge of the screen pending until it intersects', () => {
    const { root, items } = markedRoot(1);
    const [target] = items as [HTMLElement];
    const { Observer, state } = fakeObserver();
    initReveal({ root, Observer, reducedMotion: false });

    state.callback?.([entry(target, false, 0)]);

    expect(target.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    expect(state.unobserved).toEqual([]);
  });

  it('reveals a target that starts in view as soon as the observer reports it', () => {
    const { root, items } = markedRoot(3);
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });
    expect(items.map((item) => item.getAttribute('data-reveal'))).toEqual([
      REVEAL_PENDING,
      REVEAL_PENDING,
      REVEAL_PENDING,
    ]);

    state.callback?.([
      entry(items[0] as HTMLElement, true, 40),
      entry(items[1] as HTMLElement, true, 200),
      entry(items[2] as HTMLElement, false, 2400),
    ]);

    expect(items.map((item) => item.getAttribute('data-reveal'))).toEqual([
      REVEAL_SHOWN,
      REVEAL_SHOWN,
      REVEAL_PENDING,
    ]);
    expect(items.map(delayOf)).toEqual(['0ms', '70ms', '']);
  });

  it('shows every target and observes nothing when reduced motion is requested', () => {
    const root = document.createElement('div');
    const first = document.createElement('section');
    first.setAttribute('data-reveal', '');
    const second = document.createElement('section');
    second.setAttribute('data-reveal', 'pending');
    const group = document.createElement('ul');
    group.setAttribute('data-reveal-group', '');
    const child = document.createElement('li');
    group.append(child);
    root.append(first, second, group);
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: true });

    expect(state.constructed).toBe(0);
    expect(state.observed).toEqual([]);
    expect(first.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(second.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(child.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(delayOf(first)).toBe('');
  });

  it('shows every target at once where the browser has no IntersectionObserver', () => {
    const { root, items } = markedRoot(2);

    initReveal({ root, Observer: null, reducedMotion: false });

    expect(items.map((item) => item.getAttribute('data-reveal'))).toEqual([
      REVEAL_SHOWN,
      REVEAL_SHOWN,
    ]);
    expect(items.map(delayOf)).toEqual(['', '']);
  });

  it('does nothing when there are no marked targets', () => {
    const root = document.createElement('div');
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });

    expect(state.constructed).toBe(0);
    expect(state.observed).toEqual([]);
  });

  it('uses the document root by default', () => {
    const target = document.createElement('section');
    target.setAttribute('data-reveal', '');
    document.body.append(target);
    const { Observer, state } = fakeObserver();

    try {
      initReveal({ Observer, reducedMotion: false });
      expect(state.observed).toEqual([target]);
      expect(target.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    } finally {
      target.remove();
    }
  });

  it('uses the browser IntersectionObserver by default', () => {
    const { root, items } = markedRoot(1);
    const { Observer, state } = fakeObserver();
    vi.stubGlobal('IntersectionObserver', Observer);

    initReveal({ root, reducedMotion: false });

    expect(state.constructed).toBe(1);
    expect(state.observed).toEqual(items);
    expect(items[0]?.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
  });

  it('reads the reduced-motion preference from matchMedia by default', () => {
    const { root, items } = markedRoot(1);
    const { Observer, state } = fakeObserver();
    const matchMedia = vi
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);

    initReveal({ root, Observer });

    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(state.constructed).toBe(0);
    expect(items[0]?.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
  });

  it('observes when matchMedia reports no reduced-motion preference', () => {
    const { root, items } = markedRoot(1);
    const { Observer, state } = fakeObserver();
    const matchMedia = vi
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: false } as MediaQueryList);

    initReveal({ root, Observer });

    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(state.constructed).toBe(1);
    expect(items[0]?.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
  });

  it('treats a missing reduced-motion query as no preference', () => {
    const { root, items } = markedRoot(1);
    const { Observer, state } = fakeObserver();
    const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: undefined,
    });

    try {
      initReveal({ root, Observer });
      expect(state.constructed).toBe(1);
      expect(items[0]?.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    } finally {
      if (original) Object.defineProperty(window, 'matchMedia', original);
      else Reflect.deleteProperty(window, 'matchMedia');
    }
  });
});

describe('the reveal flag', () => {
  /** An element standing in for <html>, with the flag already on, as the head script leaves it. */
  function flagged(): Element {
    const element = document.createElement('html');
    element.classList.add(REVEAL_FLAG_CLASS);
    return element;
  }

  it('is removed once the reveal has taken over, with the targets marked pending', () => {
    const { root, items } = markedRoot(2);
    const { Observer } = fakeObserver();
    const flagElement = flagged();

    initReveal({ root, Observer, reducedMotion: false, flagElement });

    expect(flagElement.classList.contains(REVEAL_FLAG_CLASS)).toBe(false);
    expect(items.map((item) => item.getAttribute('data-reveal'))).toEqual([
      REVEAL_PENDING,
      REVEAL_PENDING,
    ]);
  });

  it.each([
    ['reduced motion', { reducedMotion: true }],
    ['no IntersectionObserver', { reducedMotion: false, Observer: null }],
  ])('is removed and every target shown under %s', (_label, options) => {
    const { root, items } = markedRoot(2);
    const flagElement = flagged();

    initReveal({ root, flagElement, ...options });

    expect(flagElement.classList.contains(REVEAL_FLAG_CLASS)).toBe(false);
    expect(items.map((item) => item.getAttribute('data-reveal'))).toEqual([
      REVEAL_SHOWN,
      REVEAL_SHOWN,
    ]);
  });

  it('is removed when the page has nothing to reveal', () => {
    const root = document.createElement('div');
    const flagElement = flagged();

    initReveal({ root, flagElement, reducedMotion: false });

    expect(flagElement.classList.contains(REVEAL_FLAG_CLASS)).toBe(false);
  });

  it('is removed from the document element by default', () => {
    document.documentElement.classList.add(REVEAL_FLAG_CLASS);
    const { root } = markedRoot(1);
    const { Observer } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });

    expect(document.documentElement.classList.contains(REVEAL_FLAG_CLASS)).toBe(
      false,
    );
  });

  it('shows every target, removes the flag and rethrows when the observer cannot be set up', () => {
    const { root, items } = markedRoot(2);
    const flagElement = flagged();
    const Observer = class {
      constructor() {
        throw new Error('no observer');
      }
    } as unknown as IntersectionObserverFactory;

    expect(() =>
      initReveal({ root, Observer, reducedMotion: false, flagElement }),
    ).toThrow('no observer');

    expect(flagElement.classList.contains(REVEAL_FLAG_CLASS)).toBe(false);
    expect(items.map((item) => item.getAttribute('data-reveal'))).toEqual([
      REVEAL_SHOWN,
      REVEAL_SHOWN,
    ]);
  });
});

describe('the head script', () => {
  interface Page {
    classes: Set<string>;
    timers: { run: () => void; delay: number }[];
  }

  /** Runs the head script against a fake page and reports what it left behind. */
  function runScript(options: {
    observer?: boolean;
    reduced?: boolean;
    matchMedia?: boolean;
    throwOnTimer?: boolean;
  }): Page {
    const page: Page = { classes: new Set(), timers: [] };
    const documentStub = {
      documentElement: {
        classList: {
          add: (name: string) => page.classes.add(name),
          remove: (name: string) => page.classes.delete(name),
        },
      },
    };
    const windowStub: Record<string, unknown> =
      options.observer === false ? {} : { IntersectionObserver: class {} };
    const queries: string[] = [];
    const matchMedia =
      options.matchMedia === false
        ? undefined
        : (query: string) => {
            queries.push(query);
            return { matches: options.reduced === true };
          };
    const setTimeoutStub = (run: () => void, delay: number): void => {
      if (options.throwOnTimer) throw new Error('no timers');
      page.timers.push({ run, delay });
    };
    new Function(
      'window',
      'document',
      'matchMedia',
      'setTimeout',
      REVEAL_PREHIDE_SCRIPT,
    )(windowStub, documentStub, matchMedia, setTimeoutStub);
    return page;
  }

  it('sets the flag when scripting runs, the observer exists and motion is allowed', () => {
    const page = runScript({});
    expect(page.classes).toEqual(new Set([REVEAL_FLAG_CLASS]));
  });

  it('removes the flag by itself after three seconds, so content never stays hidden on screen', () => {
    const page = runScript({});
    expect(REVEAL_FLAG_TIMEOUT_MS).toBe(3000);
    expect(page.timers.map((timer) => timer.delay)).toEqual([3000]);
    page.timers[0]?.run();
    expect(page.classes.size).toBe(0);
  });

  it('leaves the flag off when the visitor prefers reduced motion', () => {
    const page = runScript({ reduced: true });
    expect(page.classes.size).toBe(0);
    expect(page.timers).toEqual([]);
  });

  it('leaves the flag off where there is no IntersectionObserver', () => {
    const page = runScript({ observer: false });
    expect(page.classes.size).toBe(0);
    expect(page.timers).toEqual([]);
  });

  it('treats a missing matchMedia as no preference', () => {
    const page = runScript({ matchMedia: false });
    expect(page.classes).toEqual(new Set([REVEAL_FLAG_CLASS]));
  });

  it('leaves the flag off and throws nothing when the timer cannot be armed', () => {
    const page = runScript({ throwOnTimer: true });
    expect(page.classes.size).toBe(0);
  });
});
