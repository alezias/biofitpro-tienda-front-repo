// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOTION_FLAG_CLASS } from './prehide';
import {
  CARD_MARGIN,
  PRESHOW_MARGIN,
  EASE_EXPO_OUT,
  EASE_QUART_OUT,
  type Frames,
  SHOW_AT_ONCE_EVENT,
  TRIGGER_MARGIN,
} from './presets';
import { type AnimateFn, type InViewFn, initMotion } from './reveal';

const VIEWPORT = 1000;

interface Call {
  element: HTMLElement;
  frames: Partial<Frames>;
  options: { duration: number; delay: number; ease: number[] };
  finish: () => void;
  fail: () => void;
}

/** A fake animate that records each call and lets the test finish or fail it. */
function fakeAnimate(): {
  animate: AnimateFn;
  calls: Call[];
  fades: Call[];
  cancelled: HTMLElement[];
} {
  const calls: Call[] = [];
  const fades: Call[] = [];
  const cancelled: HTMLElement[] = [];
  const animate: AnimateFn = (element, frames, options) => {
    let finish: () => void = () => undefined;
    let fail: () => void = () => undefined;
    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = () => reject(new Error('cancelled'));
    });
    // An opacity-only run is the fade of a cascading card, kept apart from the move itself.
    const fadeOnly = frames.transform === undefined;
    (fadeOnly ? fades : calls).push({ element, frames, options, finish, fail });
    return { finished, cancel: () => void cancelled.push(element) };
  };
  return { animate, calls, fades, cancelled };
}

/**
 * A fake inView. `report` delivers an element to the observer that watches it for its move, the
 * way the browser does; `near` delivers it to the pre-show observer, and `leave` ends that visit.
 * `seen` lists the move observers only; the pre-show observer is in `nearSeen`.
 */
function fakeInView(): {
  inView: InViewFn;
  seen: { elements: Element[]; margin: string }[];
  nearSeen: Element[][];
  report: (element: Element, top: number) => void;
  near: (element: Element) => void;
  leave: (element: Element) => void;
  /** Reports the element entirely above the screen and never in view, to every observer that watches it. */
  above: (element: Element, only?: string) => void;
  disconnected: string[];
} {
  const seen: { elements: Element[]; margin: string }[] = [];
  const nearSeen: Element[][] = [];
  const disconnected: string[] = [];
  type Callback = Parameters<InViewFn>[1];
  const moves = new Map<Element, Callback>();
  const nears = new Map<Element, Callback>();
  const ends = new Map<Element, () => void>();
  const skips: {
    margin: string;
    element: Element;
    skipped: (e: Element) => void;
  }[] = [];
  const inView: InViewFn = (elements, callback, options) => {
    if (options.skipped)
      for (const element of elements)
        skips.push({
          margin: options.margin,
          element,
          skipped: options.skipped,
        });
    const isNear = options.margin === PRESHOW_MARGIN;
    if (isNear) nearSeen.push(elements);
    else seen.push({ elements, margin: options.margin });
    for (const element of elements)
      (isNear ? nears : moves).set(element, callback);
    return () => void disconnected.push(options.margin);
  };
  const report = (element: Element, top: number): void => {
    moves.get(element)?.(element, {
      boundingClientRect: { top },
    } as IntersectionObserverEntry);
  };
  const near = (element: Element): void => {
    const end = nears.get(element)?.(element, {
      boundingClientRect: { top: 1000 },
    } as IntersectionObserverEntry);
    if (end) ends.set(element, end);
  };
  const leave = (element: Element): void => {
    ends.get(element)?.();
    ends.delete(element);
  };
  const above = (element: Element, only?: string): void => {
    for (const skip of skips)
      if (
        skip.element === element &&
        (only === undefined || skip.margin === only)
      )
        skip.skipped(element);
  };
  return { inView, seen, nearSeen, report, near, leave, above, disconnected };
}

interface Page {
  root: HTMLElement;
  flag: HTMLElement;
}

/** A page with the flag on, `body` as the markup and the intensity on <main>. */
function makePage(body: string, intensity = 'rich', flagged = true): Page {
  const flag = document.createElement('html');
  if (flagged) flag.classList.add(MOTION_FLAG_CLASS);
  const root = document.createElement('div');
  root.innerHTML = `<main data-motion="${intensity}">${body}</main>`;
  return { root, flag };
}

function get(page: Page, selector: string): HTMLElement {
  const element = page.root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
}

/** The style attribute as written, empty when it is absent or was emptied. */
function inlineStyle(element: HTMLElement): string {
  return element.getAttribute('style') ?? '';
}

function style(element: HTMLElement, property: string): string {
  return element.style.getPropertyValue(property);
}

function start(page: Page, extra: Parameters<typeof initMotion>[0] = {}) {
  const animation = fakeAnimate();
  const watching = fakeInView();
  const stop = initMotion({
    root: page.root,
    flagElement: page.flag,
    reducedMotion: false,
    printing: false,
    phone: false,
    scrollSpeed: () => 0,
    animate: animation.animate,
    inView: watching.inView,
    ...extra,
  });
  return { ...animation, ...watching, stop };
}

const flush = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  vi.stubGlobal('innerHeight', VIEWPORT);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the hand-over from the head script', () => {
  it('removes the flag once the elements wear their start state', () => {
    const page = makePage('<h2 data-motion-move="rise" id="h">Hola</h2>');
    start(page);
    expect(page.flag.classList.contains(MOTION_FLAG_CLASS)).toBe(false);
    const heading = get(page, '#h');
    expect(style(heading, 'opacity')).toBe('0.001');
    expect(style(heading, 'transform')).toBe('translateY(28px)');
    expect(style(heading, 'clip-path')).toBe('inset(0 0 100% 0)');
  });

  it('watches the elements with the trigger inside the bottom of the screen', () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2><p data-motion-move="follow" id="p"></p>',
    );
    const { seen } = start(page);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.elements).toEqual([get(page, '#h'), get(page, '#p')]);
    expect(seen[0]?.margin).toBe(TRIGGER_MARGIN);
    expect(TRIGGER_MARGIN).toBe('0px 0px -8% 0px');
  });

  it('watches the cascading cards on their own, with no margin, apart from the headings', () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2><ul data-motion-move="cascade"><li id="a"></li><li id="b"></li></ul>',
    );
    const { seen } = start(page);
    expect(
      seen.map((call) => [call.margin, call.elements.map((el) => el.id)]),
    ).toEqual([
      [TRIGGER_MARGIN, ['h']],
      [CARD_MARGIN, ['a', 'b']],
    ]);
    expect(CARD_MARGIN).toBe('0px');
  });

  it('does nothing when the flag is already gone (the 3 s safety net, or the head script held back)', () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2>',
      'rich',
      false,
    );
    const { seen, calls } = start(page);
    expect(seen).toEqual([]);
    expect(calls).toEqual([]);
    expect(inlineStyle(get(page, '#h'))).toBe('');
  });

  it('does nothing under reduced motion, and still removes the flag', () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { seen } = start(page, { reducedMotion: true });
    expect(seen).toEqual([]);
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(page.flag.classList.contains(MOTION_FLAG_CLASS)).toBe(false);
  });

  it('does nothing while printing, and still removes the flag', () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { seen } = start(page, { printing: true });
    expect(seen).toEqual([]);
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(page.flag.classList.contains(MOTION_FLAG_CLASS)).toBe(false);
  });

  it('asks matchMedia for reduced motion and print when they are not given', () => {
    const queries: string[] = [];
    vi.stubGlobal('matchMedia', (query: string) => {
      queries.push(query);
      return { matches: query === '(prefers-reduced-motion: reduce)' };
    });
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const animation = fakeAnimate();
    const watching = fakeInView();
    initMotion({
      root: page.root,
      flagElement: page.flag,
      animate: animation.animate,
      inView: watching.inView,
    });
    expect(queries).toEqual(['(prefers-reduced-motion: reduce)', 'print']);
    expect(watching.seen).toEqual([]);
  });

  it('removes the flag when the page has nothing to move', () => {
    const page = makePage('<p>Nada</p>');
    const { seen } = start(page);
    expect(seen).toEqual([]);
    expect(page.flag.classList.contains(MOTION_FLAG_CLASS)).toBe(false);
  });

  it('shows everything again and rethrows when the setup fails', () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2><ul data-motion-move="cascade"><li id="c"><img data-motion-photo id="img"></li></ul>',
    );
    const failing: InViewFn = () => {
      throw new Error('no observer');
    };
    expect(() => start(page, { inView: failing })).toThrow('no observer');
    for (const id of ['#h', '#c', '#img']) {
      const element = get(page, id);
      expect(style(element, 'opacity')).toBe('');
      expect(style(element, 'transform')).toBe('');
      expect(style(element, 'clip-path')).toBe('');
    }
    expect(page.flag.classList.contains(MOTION_FLAG_CLASS)).toBe(false);
  });
});

describe('a reveal', () => {
  it('plays the move of the element, with its timing', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls } = start(page);
    report(get(page, '#h'), 900);
    await flush();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.element).toBe(get(page, '#h'));
    expect(calls[0]?.frames).toEqual({
      opacity: [0.001, 1],
      transform: ['translateY(28px)', 'none'],
      clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'],
    });
    expect(calls[0]?.options).toEqual({
      duration: 0.75,
      delay: 0,
      ease: EASE_EXPO_OUT,
    });
  });

  it('keeps the start state until the animation has finished, then removes every inline style', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls } = start(page);
    const heading = get(page, '#h');
    report(heading, 900);
    await flush();
    expect(style(heading, 'clip-path')).toBe('inset(0 0 100% 0)');
    calls[0]?.finish();
    await flush();
    expect(inlineStyle(heading)).toBe('');
  });

  it('removes the inline styles when the animation fails', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls } = start(page);
    const heading = get(page, '#h');
    report(heading, 900);
    await flush();
    calls[0]?.fail();
    await flush();
    expect(inlineStyle(heading)).toBe('');
  });

  it('removes the inline styles when the animation cannot start', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const broken: AnimateFn = () => {
      throw new Error('no animations');
    };
    const { report } = start(page, { animate: broken });
    const heading = get(page, '#h');
    expect(() => report(heading, 900)).not.toThrow();
    await flush();
    expect(inlineStyle(heading)).toBe('');
  });

  it('plays each element once, however often it is reported', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls } = start(page);
    report(get(page, '#h'), 900);
    await flush();
    report(get(page, '#h'), 900);
    await flush();
    expect(calls).toHaveLength(1);
  });

  it('ignores an element it does not know', async () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2><p id="other"></p>',
    );
    const { report, calls } = start(page);
    report(get(page, '#other'), 900);
    await flush();
    expect(calls).toEqual([]);
  });

  it('plays the catch-up of an element first seen above the middle of the screen', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls } = start(page);
    const heading = get(page, '#h');
    report(heading, 499);
    await flush();
    expect(calls[0]?.frames).toEqual({
      opacity: [0.001, 1],
      transform: ['translateY(14px)', 'none'],
    });
    expect(calls[0]?.options).toEqual({
      duration: 0.3,
      delay: 0,
      ease: EASE_QUART_OUT,
    });
    expect(style(heading, 'clip-path')).toBe('');
  });

  it('plays the full move at the middle of the screen and below', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls } = start(page);
    report(get(page, '#h'), 500);
    await flush();
    expect(calls[0]?.options.duration).toBe(0.75);
  });

  it('reads the height of the screen from the window when none is given', async () => {
    vi.stubGlobal('innerHeight', 400);
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const animation = fakeAnimate();
    const watching = fakeInView();
    initMotion({
      root: page.root,
      flagElement: page.flag,
      reducedMotion: false,
      printing: false,
      animate: animation.animate,
      inView: watching.inView,
    });
    watching.report(get(page, '#h'), 250);
    await flush();
    expect(animation.calls[0]?.options.duration).toBe(0.75);
    watching.report(get(page, '#h'), 100);
  });
});

describe('what was jumped past', () => {
  const MARKUP = `
    <h2 data-motion-move="rise" id="a"></h2>
    <h2 data-motion-move="rise" id="b"></h2>
    <h2 data-motion-move="rise" id="c"></h2>`;

  it('shows every earlier waiting element at once, with no animation', async () => {
    const page = makePage(MARKUP);
    const { report, calls } = start(page);
    report(get(page, '#c'), 800);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['c']);
    for (const id of ['#a', '#b']) expect(inlineStyle(get(page, id))).toBe('');
  });

  it('leaves the later elements hidden, and animates them when they come', async () => {
    const page = makePage(MARKUP);
    const { report, calls } = start(page);
    report(get(page, '#b'), 800);
    await flush();
    expect(style(get(page, '#c'), 'opacity')).toBe('0.001');
    report(get(page, '#c'), 800);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['b', 'c']);
  });

  it('does not show an element earlier in the same moment before it plays', async () => {
    const page = makePage(MARKUP);
    const { report, calls } = start(page);
    report(get(page, '#b'), 800);
    report(get(page, '#a'), 800);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['a', 'b']);
  });

  it('does not animate an element that was shown at once when it is reported later', async () => {
    const page = makePage(MARKUP);
    const { report, calls } = start(page);
    report(get(page, '#c'), 800);
    await flush();
    report(get(page, '#a'), 800);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['c']);
  });
});

describe('a cascade', () => {
  const GRID = `<ul data-motion-move="cascade" id="grid">
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<li id="card${i}"></li>`).join('')}
  </ul>`;

  it('moves the direct children, not the group', () => {
    const page = makePage(GRID);
    const { seen } = start(page);
    expect(seen[0]?.elements.map((el) => el.id)).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `card${i}`),
    );
    expect(inlineStyle(get(page, '#grid'))).toBe('');
    expect(style(get(page, '#card3'), 'opacity')).toBe('0');
    expect(style(get(page, '#card3'), 'transform')).toBe('translateY(40px)');
  });

  it('staggers the cards that arrive together in reading order, whatever order they are reported in', async () => {
    const page = makePage(GRID);
    const { report, calls } = start(page);
    for (const i of [2, 0, 1]) report(get(page, `#card${i}`), 900);
    await flush();
    expect(
      calls.map((call) => [
        call.element.id,
        Math.round(call.options.delay * 1000),
      ]),
    ).toEqual([
      ['card0', 0],
      ['card1', 50],
      ['card2', 100],
    ]);
  });

  it('keeps the step at 70 ms for a batch of two, and cuts it so no batch waits over 100 ms', async () => {
    const delays = async (count: number): Promise<number[]> => {
      const page = makePage(GRID);
      const { report, calls } = start(page);
      for (let i = 0; i < count; i++) report(get(page, `#card${i}`), 900);
      await flush();
      return calls.map((call) => Math.round(call.options.delay * 1000));
    };
    expect(await delays(1)).toEqual([0]);
    expect(await delays(2)).toEqual([0, 70]);
    expect(await delays(3)).toEqual([0, 50, 100]);
    expect(await delays(4)).toEqual([0, 33, 67, 100]);
    expect(await delays(8)).toEqual([0, 14, 29, 43, 57, 71, 86, 100]);
  });

  it('cuts the step to 40 ms on a quick page, and to the 100 ms window for a big batch', async () => {
    const page = makePage(GRID, 'quick');
    const { report, calls } = start(page);
    for (let i = 0; i < 3; i++) report(get(page, `#card${i}`), 900);
    await flush();
    expect(calls.map((call) => Math.round(call.options.delay * 1000))).toEqual([
      0, 40, 80,
    ]);
    const crowded = makePage(GRID, 'quick');
    const second = start(crowded);
    for (let i = 0; i < 8; i++) second.report(get(crowded, `#card${i}`), 900);
    await flush();
    expect(
      second.calls.map((call) => Math.round(call.options.delay * 1000)),
    ).toEqual([0, 14, 29, 43, 57, 71, 86, 100]);
  });

  it('starts the count again for a row that arrives in a later frame', async () => {
    const page = makePage(GRID);
    const { report, calls } = start(page);
    report(get(page, '#card0'), 900);
    report(get(page, '#card1'), 900);
    await flush();
    report(get(page, '#card2'), 900);
    await flush();
    expect(calls.map((call) => Math.round(call.options.delay * 1000))).toEqual([
      0, 70, 0,
    ]);
  });

  it('counts the cards of every group that trigger in the same frame as one batch', async () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="a0"></li><li id="a1"></li></ul><ul data-motion-move="cascade"><li id="b0"></li></ul>',
    );
    const { report, calls } = start(page);
    for (const id of ['b0', 'a1', 'a0']) report(get(page, `#${id}`), 900);
    await flush();
    expect(
      calls.map((call) => [
        call.element.id,
        Math.round(call.options.delay * 1000),
      ]),
    ).toEqual([
      ['a0', 0],
      ['a1', 50],
      ['b0', 100],
    ]);
  });

  it('does not count a heading that triggers in the same frame among the cards', async () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2><ul data-motion-move="cascade"><li id="a"></li><li id="b"></li></ul>',
    );
    const { report, calls } = start(page);
    for (const id of ['h', 'a', 'b']) report(get(page, `#${id}`), 900);
    await flush();
    expect(
      calls.map((call) => [
        call.element.id,
        Math.round(call.options.delay * 1000),
      ]),
    ).toEqual([
      ['h', 0],
      ['a', 0],
      ['b', 70],
    ]);
  });

  it('plays a card first seen high on the screen without a stagger', async () => {
    const page = makePage(GRID);
    const { report, calls } = start(page);
    for (const i of [0, 1, 2]) report(get(page, `#card${i}`), 100);
    await flush();
    expect(calls.map((call) => call.options.delay)).toEqual([0, 0, 0]);
    expect(calls.map((call) => call.options.duration)).toEqual([0.3, 0.3, 0.3]);
  });

  it('expands a lone child as a block, so a button or a list arrives as one piece', async () => {
    const page = makePage(
      '<div data-motion-move="cascade"><ul id="list"></ul></div>',
    );
    const { report, calls } = start(page);
    report(get(page, '#list'), 900);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['list']);
  });
});

describe('observers that call back one after the other', () => {
  const CARD = `<ul data-motion-move="cascade">
    <li id="c0"><img data-motion-photo id="p0"><i data-motion-move="pop" id="pop0"></i></li>
    <li id="c1"></li>
  </ul>`;

  it('plays the card and its photo when the badge inside it is reported first, with a microtask checkpoint between', async () => {
    const page = makePage(CARD);
    const { report, calls, fades } = start(page);
    report(get(page, '#pop0'), 900);
    await Promise.resolve();
    report(get(page, '#c0'), 900);
    await flush();
    expect(calls.map((call) => call.element.id).sort()).toEqual([
      'c0',
      'p0',
      'pop0',
    ]);
    expect(fades.map((call) => call.element.id)).toEqual(['c0']);
  });

  it('plays the same when the card is reported first', async () => {
    const page = makePage(CARD);
    const { report, calls } = start(page);
    report(get(page, '#c0'), 900);
    await Promise.resolve();
    report(get(page, '#pop0'), 900);
    await flush();
    expect(calls.map((call) => call.element.id).sort()).toEqual([
      'c0',
      'p0',
      'pop0',
    ]);
  });

  it('counts the cards of both callbacks in one batch', async () => {
    const page = makePage(CARD);
    const { report, calls } = start(page);
    report(get(page, '#c1'), 900);
    await Promise.resolve();
    report(get(page, '#c0'), 900);
    await flush();
    expect(
      calls
        .filter((call) => call.element.id.startsWith('c'))
        .map((call) => [
          call.element.id,
          Math.round(call.options.delay * 1000),
        ]),
    ).toEqual([
      ['c0', 0],
      ['c1', 70],
    ]);
  });

  it('flushes in a later task, not in the microtask checkpoint after the first callback', async () => {
    const page = makePage(CARD);
    const { report, calls } = start(page);
    report(get(page, '#pop0'), 900);
    await Promise.resolve();
    expect(calls).toEqual([]);
    expect(style(get(page, '#c0'), 'opacity')).toBe('0');
    await flush();
    expect(calls.length).toBeGreaterThan(0);
  });

  it('flushes with a timer of zero, after every callback of the moment', () => {
    vi.useFakeTimers();
    try {
      const page = makePage(CARD);
      const { report, calls } = start(page);
      report(get(page, '#pop0'), 900);
      report(get(page, '#c0'), 900);
      expect(calls).toEqual([]);
      vi.advanceTimersByTime(0);
      expect(calls.map((call) => call.element.id).sort()).toEqual([
        'c0',
        'p0',
        'pop0',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('reduced motion turned on while the page is open', () => {
  interface Query {
    matches: boolean;
    listeners: Set<() => void>;
    addEventListener: (type: string, listener: () => void) => void;
    removeEventListener: (type: string, listener: () => void) => void;
    set: (matches: boolean) => void;
  }
  function makeQuery(): Query {
    const listeners = new Set<() => void>();
    const query: Query = {
      matches: false,
      listeners,
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'change') listeners.add(listener);
      },
      removeEventListener: (type: string, listener: () => void) => {
        if (type === 'change') listeners.delete(listener);
      },
      set: (matches) => {
        query.matches = matches;
        for (const listener of [...listeners]) listener();
      },
    };
    return query;
  }
  const PAGE = `<h2 data-motion-move="rise" id="h"></h2>
    <ul data-motion-move="cascade"><li id="a"><img data-motion-photo id="img"></li><li id="b"></li></ul>`;

  it('shows everything still waiting and clears the start state of what is running', async () => {
    const page = makePage(PAGE);
    const query = makeQuery();
    const { report, cancelled } = start(page, { reducedMotionQuery: query });
    report(get(page, '#h'), 900);
    await flush();
    query.set(true);
    for (const id of ['#h', '#a', '#b', '#img'])
      expect(inlineStyle(get(page, id))).toBe('');
    expect(cancelled.map((element) => element.id)).toEqual(['h']);
  });

  it('disconnects the observers and stops answering them', async () => {
    const page = makePage(PAGE);
    const query = makeQuery();
    const { report, calls, disconnected } = start(page, {
      reducedMotionQuery: query,
    });
    query.set(true);
    expect(disconnected.sort()).toEqual([
      '0px',
      '0px 0px -8% 0px',
      PRESHOW_MARGIN,
    ]);
    report(get(page, '#a'), 900);
    await flush();
    expect(calls).toEqual([]);
  });

  it('drops a batch that was waiting for its flush', async () => {
    const page = makePage(PAGE);
    const query = makeQuery();
    const { report, calls } = start(page, { reducedMotionQuery: query });
    report(get(page, '#a'), 900);
    query.set(true);
    await flush();
    expect(calls).toEqual([]);
    expect(inlineStyle(get(page, '#a'))).toBe('');
  });

  it('removes its listeners: the change, the focus and the scroll', () => {
    const page = makePage(PAGE);
    const query = makeQuery();
    const removed = vi.spyOn(window, 'removeEventListener');
    const animation = fakeAnimate();
    const watching = fakeInView();
    initMotion({
      root: page.root,
      flagElement: page.flag,
      reducedMotion: false,
      printing: false,
      reducedMotionQuery: query,
      animate: animation.animate,
      inView: watching.inView,
    });
    expect(query.listeners.size).toBe(1);
    query.set(true);
    expect(query.listeners.size).toBe(0);
    expect(removed.mock.calls.map(([type]) => type)).toContain('scroll');
    const rootRemoved = vi.spyOn(page.root, 'removeEventListener');
    query.set(true);
    expect(rootRemoved).not.toHaveBeenCalled();
  });

  it('ignores a change that leaves reduced motion off', async () => {
    const page = makePage(PAGE);
    const query = makeQuery();
    const { report, calls } = start(page, { reducedMotionQuery: query });
    query.set(false);
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    report(get(page, '#h'), 900);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['h']);
  });

  it('is what the returned stop function does, once, whenever it is called', () => {
    const page = makePage(PAGE);
    const query = makeQuery();
    const { stop, disconnected } = start(page, { reducedMotionQuery: query });
    stop();
    stop();
    expect(disconnected).toHaveLength(3);
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(query.listeners.size).toBe(0);
  });

  it('listens to the real matchMedia when no query is given', () => {
    const query = makeQuery();
    const matchMedia = vi.fn(() => query);
    vi.stubGlobal('matchMedia', matchMedia);
    const page = makePage(PAGE);
    start(page);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(query.listeners.size).toBe(1);
    query.set(true);
    expect(inlineStyle(get(page, '#h'))).toBe('');
  });

  it('does nothing about the preference where matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    const page = makePage(PAGE);
    expect(() => start(page)).not.toThrow();
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
  });
});

describe('a card whose rise cannot start after its fade did', () => {
  it('cancels the fade that already started and shows the card', async () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="a"></li></ul>',
    );
    const cancelled: string[] = [];
    let calls = 0;
    const animate: AnimateFn = (element, frames) => {
      calls += 1;
      if (frames.transform) throw new Error('no animations');
      return {
        finished: new Promise<void>(() => undefined),
        cancel: () => void cancelled.push(element.id),
      };
    };
    const { report } = start(page, { animate });
    const card = get(page, '#a');
    expect(() => report(card, 900)).not.toThrow();
    await flush();
    expect(calls).toBe(2);
    expect(cancelled).toEqual(['a']);
    expect(inlineStyle(card)).toBe('');
  });

  it('does not stop a fade that has no cancel of its own', async () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="a"></li></ul>',
    );
    const animate: AnimateFn = (_element, frames) => {
      if (frames.transform) throw new Error('no animations');
      return { finished: new Promise<void>(() => undefined) };
    };
    const { report } = start(page, { animate });
    expect(() => report(get(page, '#a'), 900)).not.toThrow();
    await flush();
    expect(inlineStyle(get(page, '#a'))).toBe('');
  });
});

describe('stopping twice, and stopping after the page changed its mind', () => {
  it('cancels each running animation once, however many times it is stopped', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, stop, cancelled } = start(page);
    report(get(page, '#h'), 900);
    await flush();
    stop();
    stop();
    expect(cancelled.map((element) => element.id)).toEqual(['h']);
  });

  it('does not play what is reported after the stop, even if the flush was already scheduled', () => {
    vi.useFakeTimers();
    try {
      const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
      const { report, stop, calls } = start(page);
      report(get(page, '#h'), 900);
      stop();
      vi.advanceTimersByTime(0);
      expect(calls).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a jump past targets that were never in view', () => {
  const PAGE = `<h2 data-motion-move="rise" id="h"></h2>
    <ul data-motion-move="cascade">
      <li id="a"><img data-motion-photo id="img"><i data-motion-move="pop" id="pop"></i></li><li id="b"></li>
    </ul>
    <p data-motion-move="follow" id="p"></p>`;
  const ALL = ['#h', '#a', '#img', '#pop', '#b', '#p'];

  it('shows every target at once when the destination has none: all of them are above the screen', async () => {
    const page = makePage(PAGE);
    const { above, report, calls, fades } = start(page);
    for (const id of ['h', 'a', 'pop', 'b', 'p']) above(get(page, `#${id}`));
    for (const id of ALL) expect(inlineStyle(get(page, id))).toBe('');
    report(get(page, '#b'), -10);
    await flush();
    expect(calls).toEqual([]);
    expect(fades).toEqual([]);
  });

  it('shows only the targets above the screen, and animates the others when they come', async () => {
    const page = makePage(PAGE);
    const { above, report, calls } = start(page);
    above(get(page, '#h'));
    above(get(page, '#a'));
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(inlineStyle(get(page, '#a'))).toBe('');
    expect(inlineStyle(get(page, '#img'))).toBe('');
    expect(style(get(page, '#b'), 'opacity')).toBe('0');
    expect(style(get(page, '#p'), 'opacity')).toBe('0');
    report(get(page, '#b'), 900);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['b']);
  });

  it('shows what comes before the skipped target too, in document order, when only a later one is reported', () => {
    const page = makePage(PAGE);
    const { above } = start(page);
    above(get(page, '#b'));
    for (const id of ['#h', '#a', '#img', '#pop', '#b'])
      expect(inlineStyle(get(page, id))).toBe('');
    expect(style(get(page, '#p'), 'opacity')).toBe('0');
  });

  it.each([
    [TRIGGER_MARGIN, '#h'],
    [CARD_MARGIN, '#a'],
    [PRESHOW_MARGIN, '#a'],
  ])(
    'is enough when only the observer with the margin %s reports it',
    (margin, id) => {
      const page = makePage(PAGE);
      const { above } = start(page);
      above(get(page, id), margin);
      expect(inlineStyle(get(page, id))).toBe('');
    },
  );

  it('does nothing for a target that was already shown or is playing', async () => {
    const page = makePage(PAGE);
    const { above, report, calls } = start(page);
    report(get(page, '#h'), 900);
    await flush();
    above(get(page, '#h'));
    expect(style(get(page, '#h'), 'transform')).toBe('translateY(28px)');
    expect(calls).toHaveLength(1);
  });

  it('does not show a target that is below the screen', () => {
    const page = makePage(PAGE);
    start(page);
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
  });

  it('is not reported again after the stop', () => {
    const page = makePage(PAGE);
    const { stop, above } = start(page);
    stop();
    above(get(page, '#b'));
    expect(inlineStyle(get(page, '#b'))).toBe('');
  });
});

describe('a jump of more than a screen', () => {
  const PAGE = `<h2 data-motion-move="rise" id="h"></h2>
    <ul data-motion-move="cascade">
      <li id="a"><img data-motion-photo id="img"></li><li id="b"></li>
    </ul>
    <p data-motion-move="follow" id="p"></p>`;

  /** Gives an element a box whose bottom is at `bottom`, and counts how often it is measured. */
  function box(element: HTMLElement, bottom: number): { reads: () => number } {
    let reads = 0;
    element.getBoundingClientRect = () => {
      reads += 1;
      return { top: bottom - 100, bottom } as DOMRect;
    };
    return { reads: () => reads };
  }
  function jumpTo(y: number): void {
    vi.stubGlobal('scrollY', y);
    window.dispatchEvent(new Event('scroll'));
  }

  it('shows the targets entirely above the screen at once, with no animation, though no observer reported them', async () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    const { report, calls } = start(page);
    for (const id of ['h', 'a', 'b', 'p']) box(get(page, `#${id}`), -50);
    jumpTo(5000);
    for (const id of ['#h', '#a', '#img', '#b', '#p'])
      expect(inlineStyle(get(page, id))).toBe('');
    report(get(page, '#p'), 900);
    await flush();
    expect(calls).toEqual([]);
  });

  it('leaves the targets below or on the screen to their observers', () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    start(page);
    box(get(page, '#h'), -10);
    box(get(page, '#a'), 300);
    box(get(page, '#b'), 700);
    box(get(page, '#p'), 1500);
    jumpTo(-5000);
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(style(get(page, '#a'), 'opacity')).toBe('0');
    expect(style(get(page, '#b'), 'opacity')).toBe('0');
    expect(style(get(page, '#p'), 'opacity')).toBe('0');
  });

  it('shows what comes before an element above the screen, even if that is still measured below', () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    start(page);
    box(get(page, '#h'), 400);
    box(get(page, '#a'), -20);
    box(get(page, '#b'), 900);
    box(get(page, '#p'), 1400);
    jumpTo(3000);
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(inlineStyle(get(page, '#a'))).toBe('');
    expect(style(get(page, '#b'), 'opacity')).toBe('0');
  });

  it('does not take an element that is not rendered (an empty box at the top) for one above the screen', () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    start(page);
    box(get(page, '#h'), 400);
    get(page, '#p').getBoundingClientRect = () =>
      ({ top: 0, bottom: 0 }) as DOMRect;
    jumpTo(5000);
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    expect(style(get(page, '#p'), 'opacity')).toBe('0');
  });

  it('does not measure anything for a step of a screen or less', () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    start(page);
    const heading = box(get(page, '#h'), -50);
    jumpTo(VIEWPORT);
    expect(heading.reads()).toBe(0);
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    jumpTo(VIEWPORT * 2 + 1);
    expect(heading.reads()).toBe(1);
  });

  it('measures from where the last scroll left off, so a run of small steps never sweeps', () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    start(page);
    const heading = box(get(page, '#h'), -50);
    for (let y = 600; y <= 6000; y += 600) jumpTo(y);
    expect(heading.reads()).toBe(0);
  });

  it('measures only what still waits', () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    start(page);
    const heading = box(get(page, '#h'), -50);
    jumpTo(5000);
    jumpTo(10000);
    expect(heading.reads()).toBe(1);
  });

  it('stops with the others: no sweep after the stop', () => {
    vi.stubGlobal('scrollY', 0);
    const page = makePage(PAGE);
    const { stop } = start(page);
    const heading = box(get(page, '#h'), -50);
    stop();
    jumpTo(5000);
    expect(heading.reads()).toBe(0);
  });
});

describe('the pre-show of a fast scroll', () => {
  const PAGE = `<h2 data-motion-move="rise" id="h"></h2>
    <ul data-motion-move="cascade">
      <li id="a"><i data-motion-move="pop" id="pop"></i></li><li id="b"></li><li id="c"></li>
    </ul>`;

  it('watches every element that will move, from half a screen below the edge', () => {
    const page = makePage(PAGE);
    const { nearSeen } = start(page);
    expect(nearSeen).toHaveLength(1);
    expect(nearSeen[0]?.map((element) => element.id)).toEqual([
      'h',
      'a',
      'pop',
      'b',
      'c',
    ]);
    expect(PRESHOW_MARGIN).toBe('0px 0px 50% 0px');
  });

  it('does nothing at normal speed: the move still starts inside the screen', async () => {
    const page = makePage(PAGE);
    const { near, report, calls } = start(page, { scrollSpeed: () => 800 });
    near(get(page, '#h'));
    near(get(page, '#b'));
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    expect(style(get(page, '#b'), 'opacity')).toBe('0');
    report(get(page, '#b'), 900);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['b']);
  });

  it('shows an element at once, with no animation, when it comes within reach during a fast scroll', async () => {
    const page = makePage(PAGE);
    const { near, report, calls, fades } = start(page, {
      scrollSpeed: () => 801,
    });
    near(get(page, '#c'));
    expect(inlineStyle(get(page, '#c'))).toBe('');
    report(get(page, '#c'), 900);
    await flush();
    expect(calls).toEqual([]);
    expect(fades).toEqual([]);
  });

  it('shows every hidden element before it too, in document order', () => {
    const page = makePage(PAGE);
    const { near } = start(page, { scrollSpeed: () => 2000 });
    near(get(page, '#b'));
    for (const id of ['#h', '#a', '#pop', '#b'])
      expect(inlineStyle(get(page, id))).toBe('');
    expect(style(get(page, '#c'), 'opacity')).toBe('0');
  });

  it('shows the photo of a card at its size with the card', () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="a"><img data-motion-photo id="img"></li></ul>',
    );
    const { near } = start(page, { scrollSpeed: () => 2000 });
    expect(style(get(page, '#img'), 'transform')).toBe('scale(1.08)');
    near(get(page, '#a'));
    expect(inlineStyle(get(page, '#img'))).toBe('');
  });

  it('shows what is already within reach when the scroll speeds up', () => {
    const page = makePage(PAGE);
    let speed = 0;
    const { near } = start(page, { scrollSpeed: () => speed });
    near(get(page, '#b'));
    near(get(page, '#c'));
    window.dispatchEvent(new Event('scroll'));
    expect(style(get(page, '#b'), 'opacity')).toBe('0');
    speed = 801;
    window.dispatchEvent(new Event('scroll'));
    expect(inlineStyle(get(page, '#b'))).toBe('');
    expect(inlineStyle(get(page, '#c'))).toBe('');
  });

  it('does not show what has left the reach again', () => {
    const page = makePage(PAGE);
    let speed = 0;
    const { near, leave } = start(page, { scrollSpeed: () => speed });
    near(get(page, '#c'));
    leave(get(page, '#c'));
    speed = 5000;
    window.dispatchEvent(new Event('scroll'));
    expect(style(get(page, '#c'), 'opacity')).toBe('0');
  });

  it('does not play an element the batch was about to play, once it was shown', async () => {
    const page = makePage(PAGE);
    let speed = 0;
    const { near, report, calls } = start(page, { scrollSpeed: () => speed });
    report(get(page, '#a'), 900);
    speed = 900;
    near(get(page, '#a'));
    await flush();
    expect(calls).toEqual([]);
  });

  it('leaves the card to its own batch when only its badge comes within reach at normal speed', async () => {
    const page = makePage(PAGE);
    const { near, report, calls } = start(page, { scrollSpeed: () => 0 });
    near(get(page, '#pop'));
    report(get(page, '#pop'), 900);
    await Promise.resolve();
    report(get(page, '#a'), 900);
    await flush();
    expect(calls.map((call) => call.element.id).sort()).toEqual(['a', 'pop']);
  });

  it('is disconnected, and stops listening to the scroll, with the others', () => {
    const page = makePage(PAGE);
    let speed = 0;
    const removed = vi.spyOn(window, 'removeEventListener');
    const { near, stop, disconnected } = start(page, {
      scrollSpeed: () => speed,
    });
    near(get(page, '#c'));
    stop();
    expect(disconnected).toContain(PRESHOW_MARGIN);
    expect(removed.mock.calls.map(([type]) => type)).toContain('scroll');
    speed = 5000;
    window.dispatchEvent(new Event('scroll'));
    expect(inlineStyle(get(page, '#c'))).toBe('');
  });

  it('is not triggered by a scroll with nothing within reach', () => {
    const page = makePage(PAGE);
    start(page, { scrollSpeed: () => 5000 });
    window.dispatchEvent(new Event('scroll'));
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
  });
});

describe('phones', () => {
  const CARDS = `<ul data-motion-move="cascade">
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<li id="c${i}"></li>`).join('')}
  </ul>`;

  it('drops the clip of the unmask rise: rise and fade only', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls } = start(page, { phone: true });
    expect(style(get(page, '#h'), 'clip-path')).toBe('');
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    expect(style(get(page, '#h'), 'transform')).toBe('translateY(28px)');
    report(get(page, '#h'), 900);
    await flush();
    expect(calls[0]?.frames).toEqual({
      opacity: [0.001, 1],
      transform: ['translateY(28px)', 'none'],
    });
    expect(calls[0]?.options.duration).toBe(0.75);
  });

  it('is read from the md breakpoint when it is not given', () => {
    const queries: string[] = [];
    vi.stubGlobal('matchMedia', (query: string) => {
      queries.push(query);
      return {
        matches: query === '(max-width: 767.98px)',
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      };
    });
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    initMotion({
      root: page.root,
      flagElement: page.flag,
      reducedMotion: false,
      printing: false,
      scrollSpeed: () => 0,
      animate: fakeAnimate().animate,
      inView: fakeInView().inView,
    });
    expect(queries).toContain('(max-width: 767.98px)');
    expect(style(get(page, '#h'), 'clip-path')).toBe('');
  });

  it('plays at most 6 elements at once and shows the rest at once', async () => {
    const page = makePage(CARDS);
    const { report, calls } = start(page, { phone: true });
    for (let i = 0; i < 8; i++) report(get(page, `#c${i}`), 900);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual([
      'c0',
      'c1',
      'c2',
      'c3',
      'c4',
      'c5',
    ]);
    expect(inlineStyle(get(page, '#c6'))).toBe('');
    expect(inlineStyle(get(page, '#c7'))).toBe('');
    expect(style(get(page, '#c0'), 'opacity')).toBe('0');
  });

  it('staggers only the six that play', async () => {
    const page = makePage(CARDS);
    const { report, calls } = start(page, { phone: true });
    for (let i = 0; i < 8; i++) report(get(page, `#c${i}`), 900);
    await flush();
    expect(calls).toHaveLength(6);
    expect(calls.map((call) => call.options.delay).at(-1)).toBeCloseTo(
      0.0714,
      3,
    );
  });

  it('lets a later batch play once earlier elements have finished', async () => {
    const page = makePage(CARDS);
    const { report, calls, fades } = start(page, { phone: true });
    for (let i = 0; i < 6; i++) report(get(page, `#c${i}`), 900);
    await flush();
    report(get(page, '#c6'), 900);
    await flush();
    expect(inlineStyle(get(page, '#c6'))).toBe('');
    expect(calls).toHaveLength(6);
    calls[0]?.finish();
    fades[0]?.finish();
    await flush();
    report(get(page, '#c7'), 900);
    await flush();
    expect(calls.map((call) => call.element.id)).toContain('c7');
  });

  it('does not limit a screen that is not a phone', async () => {
    const page = makePage(CARDS);
    const { report, calls } = start(page, { phone: false });
    for (let i = 0; i < 8; i++) report(get(page, `#c${i}`), 900);
    await flush();
    expect(calls).toHaveLength(8);
  });

  it('counts a heading with the cards, and frees its place when it fails to start', async () => {
    const page = makePage(`<h2 data-motion-move="rise" id="h"></h2>${CARDS}`);
    let first = true;
    const animation = fakeAnimate();
    const animate: AnimateFn = (element, frames, options) => {
      if (first) {
        first = false;
        throw new Error('no animations');
      }
      return animation.animate(element, frames, options);
    };
    const { report } = start(page, { phone: true, animate });
    report(get(page, '#h'), 900);
    for (let i = 0; i < 6; i++) report(get(page, `#c${i}`), 900);
    await flush();
    expect(animation.calls).toHaveLength(6);
  });
});

describe('the fade of a cascading card', () => {
  const PAIR = `<ul data-motion-move="cascade"><li id="a"></li><li id="b"></li><li id="c"></li></ul>`;

  it('runs on its own, at once, while the rise of a later card waits for its turn', async () => {
    const page = makePage(PAIR);
    const { report, calls, fades } = start(page);
    for (const id of ['a', 'b', 'c']) report(get(page, `#${id}`), 900);
    await flush();
    expect(
      calls.map((call) => [
        call.element.id,
        Math.round(call.options.delay * 1000),
      ]),
    ).toEqual([
      ['a', 0],
      ['b', 50],
      ['c', 100],
    ]);
    expect(fades.map((call) => call.element.id)).toEqual(['a', 'b', 'c']);
    for (const fade of fades) {
      expect(fade.frames).toEqual({ opacity: [0, 1] });
      expect(fade.options).toEqual({
        duration: 0.12,
        delay: 0,
        ease: EASE_QUART_OUT,
      });
    }
    for (const call of calls) expect(call.frames.opacity).toBeUndefined();
  });

  it('is also the fade of the catch-up', async () => {
    const page = makePage(PAIR);
    const { report, fades } = start(page, { scrollSpeed: () => 2000 });
    report(get(page, '#a'), 900);
    await flush();
    expect(fades.map((call) => call.options.duration)).toEqual([0.12]);
  });

  it('keeps the start state until both the fade and the rise have finished', async () => {
    const page = makePage(PAIR);
    const { report, calls, fades } = start(page);
    const card = get(page, '#a');
    report(card, 900);
    await flush();
    fades[0]?.finish();
    await flush();
    expect(style(card, 'transform')).toBe('translateY(40px)');
    calls[0]?.finish();
    await flush();
    expect(inlineStyle(card)).toBe('');
  });

  it('clears the card when the fade fails', async () => {
    const page = makePage(PAIR);
    const { report, calls, fades } = start(page);
    const card = get(page, '#a');
    report(card, 900);
    await flush();
    calls[0]?.finish();
    fades[0]?.fail();
    await flush();
    expect(inlineStyle(card)).toBe('');
  });

  it('is not used by a heading, which keeps its own opacity', async () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    const { report, calls, fades } = start(page);
    report(get(page, '#h'), 900);
    await flush();
    expect(fades).toEqual([]);
    expect(calls[0]?.frames.opacity).toEqual([0.001, 1]);
  });
});

describe('a fast scroll', () => {
  const GRID = `<ul data-motion-move="cascade">
    <li id="c0"></li><li id="c1"></li><li id="c2"></li>
  </ul><h2 data-motion-move="rise" id="h"></h2>`;

  it('plays the catch-up for a whole batch that triggers above 800 px/s, with no stagger', async () => {
    const page = makePage(GRID);
    const { report, calls } = start(page, { scrollSpeed: () => 801 });
    for (const id of ['c0', 'c1', 'c2']) report(get(page, `#${id}`), 900);
    await flush();
    expect(calls.map((call) => call.options)).toEqual([
      { duration: 0.3, delay: 0, ease: EASE_QUART_OUT },
      { duration: 0.3, delay: 0, ease: EASE_QUART_OUT },
      { duration: 0.3, delay: 0, ease: EASE_QUART_OUT },
    ]);
    expect(calls[0]?.frames.transform).toEqual(['translateY(20px)', 'none']);
  });

  it('plays the full move at 800 px/s and below', async () => {
    const page = makePage(GRID);
    const { report, calls } = start(page, { scrollSpeed: () => 800 });
    for (const id of ['c0', 'c1', 'c2']) report(get(page, `#${id}`), 900);
    await flush();
    expect(calls.map((call) => call.options.duration)).toEqual([
      0.65, 0.65, 0.65,
    ]);
    expect(calls.map((call) => Math.round(call.options.delay * 1000))).toEqual([
      0, 50, 100,
    ]);
  });

  it('plays the catch-up for a heading too', async () => {
    const page = makePage(GRID);
    const { report, calls } = start(page, { scrollSpeed: () => 5000 });
    report(get(page, '#h'), 900);
    await flush();
    expect(calls[0]?.options).toEqual({
      duration: 0.3,
      delay: 0,
      ease: EASE_QUART_OUT,
    });
    expect(calls[0]?.frames.clipPath).toBeUndefined();
  });

  it("is measured from the window's passive scroll events when no speed is given", async () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('scrollY', 0);
    const addEventListener = vi.spyOn(window, 'addEventListener');
    const page = makePage(GRID);
    const animation = fakeAnimate();
    const watching = fakeInView();
    initMotion({
      root: page.root,
      flagElement: page.flag,
      reducedMotion: false,
      printing: false,
      animate: animation.animate,
      inView: watching.inView,
    });
    const scroll = addEventListener.mock.calls.find(
      ([type]) => type === 'scroll',
    );
    expect(scroll?.[2]).toEqual({ passive: true });
    for (const [time, y] of [
      [0, 0],
      [50, 65],
      [100, 130],
    ] as const) {
      now = time;
      vi.stubGlobal('scrollY', y);
      window.dispatchEvent(new Event('scroll'));
    }
    watching.report(get(page, '#c0'), 900);
    await flush();
    expect(animation.calls[0]?.options.duration).toBe(0.3);
  });

  it('plays the full move when the real scroll is slow', async () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const page = makePage(GRID);
    const animation = fakeAnimate();
    const watching = fakeInView();
    initMotion({
      root: page.root,
      flagElement: page.flag,
      reducedMotion: false,
      printing: false,
      animate: animation.animate,
      inView: watching.inView,
    });
    for (const [time, y] of [
      [0, 0],
      [100, 60],
    ] as const) {
      now = time;
      vi.stubGlobal('scrollY', y);
      window.dispatchEvent(new Event('scroll'));
    }
    watching.report(get(page, '#c0'), 900);
    await flush();
    expect(animation.calls[0]?.options.duration).toBe(0.65);
  });
});

describe('focus', () => {
  const PAGE = `<h2 data-motion-move="rise" id="h"></h2>
    <ul data-motion-move="cascade">
      <li id="a"><a href="#" id="link">uno</a></li>
      <li id="b"><input id="field"></li>
      <li id="c"><input id="late"></li>
    </ul>`;

  function focus(page: Page, id: string): void {
    get(page, id).dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  }

  it('shows a hidden element that takes focus, and every hidden one before it, at once', () => {
    const page = makePage(PAGE);
    const { calls } = start(page);
    focus(page, '#field');
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(inlineStyle(get(page, '#a'))).toBe('');
    expect(inlineStyle(get(page, '#b'))).toBe('');
    expect(calls).toEqual([]);
  });

  it('leaves the elements after it hidden, and animates them when they come', async () => {
    const page = makePage(PAGE);
    const { report, calls } = start(page);
    focus(page, '#field');
    expect(style(get(page, '#c'), 'opacity')).toBe('0');
    report(get(page, '#c'), 900);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['c']);
  });

  it('does not play an element again once focus has shown it', async () => {
    const page = makePage(PAGE);
    const { report, calls } = start(page);
    focus(page, '#field');
    report(get(page, '#b'), 900);
    await flush();
    expect(calls).toEqual([]);
  });

  it('does nothing for focus outside the marked elements', () => {
    const page = makePage(`${PAGE}<button id="outside"></button>`);
    start(page);
    focus(page, '#outside');
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    expect(style(get(page, '#c'), 'opacity')).toBe('0');
  });

  it('shows the whole path to a nested element: a hidden card that holds the focused badge', () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="a"><i data-motion-move="pop" id="pop"><button id="inner"></button></i></li><li id="b"></li></ul>',
    );
    start(page);
    focus(page, '#inner');
    expect(inlineStyle(get(page, '#a'))).toBe('');
    expect(inlineStyle(get(page, '#pop'))).toBe('');
    expect(style(get(page, '#b'), 'opacity')).toBe('0');
  });

  it('also shows a photo that settled with its card', () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="a"><img data-motion-photo id="img"><button id="inner"></button></li></ul>',
    );
    start(page);
    expect(style(get(page, '#img'), 'transform')).toBe('scale(1.08)');
    focus(page, '#inner');
    expect(inlineStyle(get(page, '#img'))).toBe('');
  });
});

describe('the photo of a cascading card', () => {
  const CARDS = `<ul data-motion-move="cascade">
    <li id="c0"><img data-motion-photo id="p0"></li>
    <li id="c1"><img data-motion-photo id="p1"></li>
  </ul>`;

  it('starts at 108% and settles with its card, starting with the same delay', async () => {
    const page = makePage(CARDS);
    const { report, calls } = start(page);
    expect(style(get(page, '#p1'), 'transform')).toBe('scale(1.08)');
    report(get(page, '#c0'), 900);
    report(get(page, '#c1'), 900);
    await flush();
    const photo = calls.find((call) => call.element.id === 'p1');
    expect(photo?.frames).toEqual({ transform: ['scale(1.08)', 'none'] });
    expect(photo?.options).toEqual({
      duration: 0.9,
      delay: 0.07,
      ease: EASE_EXPO_OUT,
    });
    const card = calls.find((call) => call.element.id === 'c1');
    expect(card?.options.delay).toBe(photo?.options.delay);
    photo?.finish();
    await flush();
    expect(inlineStyle(get(page, '#p1'))).toBe('');
  });

  it('does not settle in a catch-up, and is shown at its size at once', async () => {
    const page = makePage(CARDS);
    const { report, calls } = start(page);
    report(get(page, '#c0'), 100);
    await flush();
    expect(calls.map((call) => call.element.id)).toEqual(['c0']);
    expect(style(get(page, '#p0'), 'transform')).toBe('');
  });

  it('is shown at its size when its card was jumped past', async () => {
    const page = makePage(CARDS);
    const { report } = start(page);
    report(get(page, '#c1'), 900);
    await flush();
    expect(style(get(page, '#p0'), 'transform')).toBe('');
  });

  it('is left alone on a page that does not settle photos', () => {
    const page = makePage(CARDS, 'calm');
    start(page);
    expect(inlineStyle(get(page, '#p0'))).toBe('');
  });
});

describe('the intensity of the page', () => {
  it('leaves a move the intensity does not run visible and still', async () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2><span data-motion-move="pop" id="pop"></span>',
      'quick',
    );
    const { report, calls, seen } = start(page);
    expect(seen).toEqual([]);
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(inlineStyle(get(page, '#pop'))).toBe('');
    expect(calls).toEqual([]);
    report(get(page, '#h'), 900);
  });

  it('runs the cascade of a quick page with its own numbers', async () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="a"></li><li id="b"></li></ul>',
      'quick',
    );
    const { report, calls } = start(page);
    report(get(page, '#a'), 900);
    report(get(page, '#b'), 900);
    await flush();
    expect(
      calls.map((call) => [
        call.options.duration,
        Math.round(call.options.delay * 1000),
      ]),
    ).toEqual([
      [0.45, 0],
      [0.45, 40],
    ]);
  });

  it('runs the headings and the cascade, but not the pop, on a calm page', () => {
    const page = makePage(
      '<h2 data-motion-move="rise" id="h"></h2><span data-motion-move="pop" id="pop"></span>',
      'calm',
    );
    start(page);
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    expect(inlineStyle(get(page, '#pop'))).toBe('');
  });

  it.each(['', 'extreme', 'constructor', '__proto__', 'toString'])(
    'falls back to calm for the value "%s"',
    async (value) => {
      const page = makePage(
        '<span data-motion-move="pop" id="pop"></span><h2 data-motion-move="rise" id="h"></h2>',
        value,
      );
      start(page);
      expect(inlineStyle(get(page, '#pop'))).toBe('');
      expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
    },
  );

  it('falls back to calm when the page has no intensity at all', () => {
    const flag = document.createElement('html');
    flag.classList.add(MOTION_FLAG_CLASS);
    const root = document.createElement('div');
    root.innerHTML =
      '<span data-motion-move="pop" id="pop"></span><h2 data-motion-move="rise" id="h"></h2>';
    const animation = fakeAnimate();
    initMotion({
      root,
      flagElement: flag,
      reducedMotion: false,
      printing: false,
      animate: animation.animate,
      inView: fakeInView().inView,
    });
    expect(
      root.querySelector<HTMLElement>('#pop')?.getAttribute('style'),
    ).toBeNull();
    expect(
      root.querySelector<HTMLElement>('#h')?.style.getPropertyValue('opacity'),
    ).toBe('0.001');
  });
});

describe('unknown values', () => {
  it('ignores a move it does not know, leaving the element visible', () => {
    const page = makePage(
      '<h2 data-motion-move="spin" id="h"></h2><h2 data-motion-move="constructor" id="k"></h2>',
    );
    const { seen } = start(page);
    expect(seen).toEqual([]);
    expect(inlineStyle(get(page, '#h'))).toBe('');
    expect(inlineStyle(get(page, '#k'))).toBe('');
  });
});

describe('document order', () => {
  it('puts a badge inside a card between the cards, not after all of them', async () => {
    const page = makePage(
      '<ul data-motion-move="cascade"><li id="c0"><i data-motion-move="pop" id="pop0"></i></li><li id="c1"></li></ul>',
    );
    const { seen, report, calls } = start(page);
    expect(
      seen.map((call) => [call.margin, call.elements.map((el) => el.id)]),
    ).toEqual([
      [TRIGGER_MARGIN, ['pop0']],
      [CARD_MARGIN, ['c0', 'c1']],
    ]);
    report(get(page, '#c1'), 900);
    await flush();
    expect(inlineStyle(get(page, '#pop0'))).toBe('');
    expect(inlineStyle(get(page, '#c0'))).toBe('');
    expect(calls.map((call) => call.element.id)).toEqual(['c1']);
  });
});

describe('the observer wrapper of the module', () => {
  class FakeObserver {
    static all: FakeObserver[] = [];
    readonly targets: Element[] = [];
    unobserved: Element[] = [];
    disconnects = 0;
    constructor(
      readonly callback: IntersectionObserverCallback,
      readonly options?: IntersectionObserverInit,
    ) {
      FakeObserver.all.push(this);
    }
    observe(element: Element): void {
      this.targets.push(element);
    }
    unobserve(element: Element): void {
      this.unobserved.push(element);
    }
    disconnect(): void {
      this.disconnects += 1;
    }
    deliver(target: Element, isIntersecting: boolean, top: number): void {
      this.callback(
        [
          {
            target,
            isIntersecting,
            boundingClientRect: { top },
          } as unknown as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver,
      );
    }
  }

  function startReal(body: string) {
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const page = makePage(body);
    const animation = fakeAnimate();
    initMotion({
      root: page.root,
      flagElement: page.flag,
      reducedMotion: false,
      printing: false,
      phone: false,
      scrollSpeed: () => 0,
      animate: animation.animate,
    });
    return { page, animation };
  }

  it('shows a target reported above the screen without ever being in view, whichever observer reports it', () => {
    const { page } = startReal(
      '<h2 data-motion-move="rise" id="h"></h2><p data-motion-move="follow" id="p"></p>',
    );
    expect(FakeObserver.all).toHaveLength(2);
    FakeObserver.all[0]?.deliver(get(page, '#p'), false, -40);
    expect(inlineStyle(get(page, '#p'))).toBe('');
    expect(inlineStyle(get(page, '#h'))).toBe('');
  });

  it('leaves a target below the screen, which the initial pass reports with a positive top', () => {
    const { page } = startReal('<h2 data-motion-move="rise" id="h"></h2>');
    FakeObserver.all[0]?.deliver(get(page, '#h'), false, 900);
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
  });

  it('does not treat an element with an empty box at the top (not rendered) as jumped past', () => {
    const { page } = startReal('<h2 data-motion-move="rise" id="h"></h2>');
    FakeObserver.all[0]?.deliver(get(page, '#h'), false, 0);
    expect(style(get(page, '#h'), 'opacity')).toBe('0.001');
  });

  it('stops watching an element once it has been in view, and keeps the pre-show watching', async () => {
    const { page, animation } = startReal(
      '<h2 data-motion-move="rise" id="h"></h2>',
    );
    const [moves, near] = FakeObserver.all;
    moves?.deliver(get(page, '#h'), true, 700);
    await flush();
    expect(animation.calls).toHaveLength(1);
    expect(moves?.unobserved).toEqual([get(page, '#h')]);
    expect(near?.unobserved).toEqual([]);
  });

  it('calls the end function of an element that leaves, and watches it again when it returns', () => {
    const { page } = startReal('<h2 data-motion-move="rise" id="h"></h2>');
    const near = FakeObserver.all[1];
    near?.deliver(get(page, '#h'), true, 1000);
    near?.deliver(get(page, '#h'), true, 1000);
    near?.deliver(get(page, '#h'), false, 2000);
    near?.deliver(get(page, '#h'), true, 1000);
    expect(near?.unobserved).toEqual([]);
  });

  it('disconnects every observer when it stops', () => {
    const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const stop = initMotion({
      root: page.root,
      flagElement: page.flag,
      reducedMotion: false,
      printing: false,
      phone: false,
      scrollSpeed: () => 0,
      animate: fakeAnimate().animate,
    });
    stop();
    expect(FakeObserver.all.map((observer) => observer.disconnects)).toEqual([
      1, 1,
    ]);
  });
});

describe('the real Motion defaults', () => {
  it('observes with a real IntersectionObserver and animates with the Web Animations API', async () => {
    const created: {
      options: IntersectionObserverInit | undefined;
      elements: Element[];
      callback: IntersectionObserverCallback;
    }[] = [];
    class FakeObserver {
      private readonly record: (typeof created)[number];
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        this.record = { options, elements: [], callback };
        created.push(this.record);
      }
      observe(element: Element): void {
        this.record.elements.push(element);
      }
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const animateSpy = vi.fn(() => {
      const animation = {
        onfinish: null as (() => void) | null,
        finished: Promise.resolve(),
        currentTime: 0,
        playbackRate: 1,
        playState: 'running',
        effect: { getComputedTiming: () => ({ duration: 750 }) },
        cancel: () => undefined,
        pause: () => undefined,
        play: () => undefined,
        finish: () => undefined,
      };
      return animation;
    });
    // Motion tests its targets with instanceof EventTarget, and the Node global is not the one happy-dom's elements extend.
    vi.stubGlobal(
      'EventTarget',
      Object.getPrototypeOf(Node.prototype).constructor,
    );
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animateSpy,
    });
    try {
      const page = makePage('<h2 data-motion-move="rise" id="h"></h2>');
      initMotion({
        root: page.root,
        flagElement: page.flag,
        reducedMotion: false,
        printing: false,
      });
      const observer = created[0];
      expect(observer?.options?.rootMargin).toBe('0px 0px -8% 0px');
      expect(observer?.elements).toEqual([get(page, '#h')]);
      const heading = get(page, '#h');
      observer?.callback(
        [
          {
            target: heading,
            isIntersecting: true,
            boundingClientRect: { top: 900 },
          } as unknown as IntersectionObserverEntry,
        ],
        observer as unknown as IntersectionObserver,
      );
      await flush();
      expect(animateSpy).toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    }
  });
});

describe('a page that re-orders the cards it shows', () => {
  const PAGE = `<ul data-motion-move="cascade">
      <li id="a"></li>
      <li id="b"></li>
    </ul>`;

  /** The event a listing sends when a sort re-orders the cards: the cards on screen, in its detail. */
  function showAtOnce(page: Page, ...ids: string[]): void {
    get(page, 'ul').dispatchEvent(
      new CustomEvent(SHOW_AT_ONCE_EVENT, {
        bubbles: true,
        detail: ids.map((id) => get(page, `#${id}`)),
      }),
    );
  }

  it('shows the cards it names at once, with no move', async () => {
    const page = makePage(PAGE);
    const { report, calls, fades } = start(page);
    showAtOnce(page, 'a');
    expect(inlineStyle(get(page, '#a'))).toBe('');
    report(get(page, '#a'), 500);
    await flush();
    expect(calls).toEqual([]);
    expect(fades).toEqual([]);
  });

  it('leaves the cards it does not name waiting, and moves them when they come', async () => {
    const page = makePage(PAGE);
    const { report, calls } = start(page);
    showAtOnce(page, 'a');
    report(get(page, '#b'), 500);
    await flush();
    expect(calls.map((call) => call.element)).toEqual([get(page, '#b')]);
  });

  it('does not restart a card that is already moving', async () => {
    const page = makePage(PAGE);
    const { report, cancelled } = start(page);
    report(get(page, '#b'), 500);
    await flush();
    const moving = style(get(page, '#b'), 'transform');
    showAtOnce(page, 'b');
    expect(style(get(page, '#b'), 'transform')).toBe(moving);
    expect(cancelled).toEqual([]);
  });
});

describe('a page whose cards a listing re-orders', () => {
  // A card's display is read from the page, so these pages are attached to the document.
  afterEach(() => document.body.replaceChildren());

  /** The page as a listing leaves it: the card `a` is not shown yet, the card `b` is. */
  const HIDDEN_FIRST = `<ul data-motion-move="cascade">
      <li id="a" style="display: none"></li>
      <li id="b"></li>
    </ul>`;

  it('a focus does not pass a card the page has not shown either', () => {
    const page = makePage(HIDDEN_FIRST);
    document.body.append(page.root);
    const { calls } = start(page);
    get(page, '#b').dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(style(get(page, '#a'), 'opacity')).toBe('0');
    expect(calls).toEqual([]);
  });

  it('does not pass a card the page has not shown: it keeps its start state until it is shown', async () => {
    const page = makePage(HIDDEN_FIRST);
    document.body.append(page.root);
    const { report, calls } = start(page);
    report(get(page, '#b'), 500);
    await flush();
    expect(style(get(page, '#a'), 'opacity')).toBe('0');
    expect(calls.map((call) => call.element)).toEqual([get(page, '#b')]);
  });

  it('still animates a card a later page shows, after the listing moved the cards', async () => {
    const page = makePage(HIDDEN_FIRST);
    document.body.append(page.root);
    const { report, calls } = start(page);
    get(page, 'ul').prepend(get(page, '#b'));
    report(get(page, '#b'), 500);
    await flush();
    expect(style(get(page, '#a'), 'opacity')).toBe('0');
    get(page, '#a').style.display = '';
    report(get(page, '#a'), 500);
    await flush();
    expect(calls.map((call) => call.element)).toContain(get(page, '#a'));
  });

  it('staggers a batch in the order the cards are on the page now, not the order of the markup', async () => {
    const page = makePage(`<ul data-motion-move="cascade">
        <li id="a"></li>
        <li id="b"></li>
        <li id="c"></li>
      </ul>`);
    document.body.append(page.root);
    const { report, calls } = start(page);
    get(page, 'ul').prepend(get(page, '#c'));
    report(get(page, '#a'), 500);
    report(get(page, '#c'), 500);
    await flush();
    const delayOf = (id: string) =>
      calls.find((call) => call.element === get(page, id))?.options.delay;
    expect(delayOf('#c')).toBe(0);
    expect(delayOf('#a')).toBe(0.07);
  });
});
