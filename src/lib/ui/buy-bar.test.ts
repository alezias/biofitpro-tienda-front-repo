// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MoveTiming } from '../motion/layout-move';
import { EASE_EXPO_OUT, EASE_QUART_OUT, PHONE_QUERY } from '../motion/presets';
import {
  type BuyBarEnv,
  COLLAPSE,
  EXPAND,
  type FadeTiming,
  initBuyBar,
  LABEL_IN,
  LABEL_OUT,
  stateFor,
} from './buy-bar';

const BAR_HTML = `
  <div data-product-order>
    <div data-product-bar="compact" data-bar-state="stuck">
      <span data-bar-backdrop></span>
      <div data-quantity></div>
      <div data-add-to-cart></div>
      <div data-order-whatsapp>
        <a><span data-bar-glyph><span data-bar-icon></span><span data-bar-label>Pedir</span></span></a>
      </div>
    </div>
    <div data-bar-strip><span data-bar-marker="land"></span><span data-bar-marker="leave"></span></div>
  </div>`;

function makeRoot(): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = BAR_HTML;
  // In the document, so the computed style of a part is read as a page reads it.
  document.body.append(host);
  return host.firstElementChild as HTMLElement;
}

interface FadeCall {
  element: HTMLElement;
  opacity: [number, number];
  timing: FadeTiming;
}

interface MoveCall {
  parts: readonly HTMLElement[];
  timing: MoveTiming | undefined;
}

/** A fake environment: it records every fade and move and lets the test report the marker and end the fades. */
function makeEnv(overrides: Partial<BuyBarEnv> = {}) {
  const fades: FadeCall[] = [];
  const moves: MoveCall[] = [];
  const cancels: ReturnType<typeof vi.fn>[] = [];
  const ends: (() => void)[] = [];
  let report: (near: boolean) => void = () => undefined;
  const stop = vi.fn();
  const env: BuyBarEnv = {
    fade: (element, keyframes, timing) => {
      fades.push({ element, opacity: keyframes.opacity, timing });
      const cancel = vi.fn();
      cancels.push(cancel);
      let end: () => void = () => undefined;
      const finished = new Promise<void>((resolve) => {
        end = resolve;
      });
      ends.push(end);
      return { finished, cancel };
    },
    move: (parts, change, timing) => {
      moves.push({ parts, timing });
      change();
      return Promise.resolve();
    },
    watch: (_markers, callback) => {
      report = callback;
      return stop;
    },
    scripting: () => true,
    phone: () => true,
    reducedMotion: () => false,
    ...overrides,
  };
  return {
    env,
    fades,
    moves,
    cancels,
    ends,
    stop,
    report: (near: boolean) => report(near),
  };
}

const stateOf = (root: HTMLElement): string | undefined =>
  root.querySelector<HTMLElement>('[data-product-bar]')?.dataset.barState;

const part = (root: HTMLElement, selector: string): HTMLElement =>
  root.querySelector(selector) as HTMLElement;

/** Lets the promise callbacks of a fade that ended run. */
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('stateFor', () => {
  it('settles the bar while the marker is on the screen and sticks it otherwise', () => {
    expect(stateFor(true)).toBe('settled');
    expect(stateFor(false)).toBe('stuck');
  });
});

describe('initBuyBar', () => {
  it('does nothing for an order box without a compact bar', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<div data-product-order><div data-product-bar="labeled"></div></div>';
    const test = makeEnv();
    const stop = initBuyBar(host.firstElementChild as HTMLElement, test.env);
    expect(stop()).toBeUndefined();
    expect(test.moves).toEqual([]);
  });

  it('does nothing when a part of the bar is missing', () => {
    const root = makeRoot();
    for (const marker of root.querySelectorAll('[data-bar-marker]'))
      marker.remove();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(true);
    expect(stateOf(root)).toBe('stuck');
  });

  it('keeps the compact row when the first report says the marker is far away', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    expect(stateOf(root)).toBe('stuck');
    expect(test.fades).toEqual([]);
  });

  it('settles at once, with no move and no fade, when the first report has the marker on the screen', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(true);
    expect(stateOf(root)).toBe('settled');
    expect(test.moves).toHaveLength(1);
    expect(test.moves[0]?.timing).toBeUndefined();
    expect(test.fades).toEqual([]);
  });

  it('moves the backdrop, the three buttons and the icon between the layouts', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    expect(test.moves[0]?.parts).toEqual([
      part(root, '[data-bar-backdrop]'),
      part(root, '[data-quantity]'),
      part(root, '[data-add-to-cart]'),
      part(root, '[data-order-whatsapp]'),
      part(root, '[data-bar-icon]'),
    ]);
  });

  it('grows the bar for 0.55 s expo-out, fades the frame out with it, and brings the label in 150 ms later', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    expect(stateOf(root)).toBe('settled');
    expect(test.moves[1]).toBeUndefined();
    expect(test.moves[0]?.timing).toEqual({
      duration: 0.55,
      ease: EASE_EXPO_OUT,
    });
    expect(test.moves[0]?.timing).toBe(EXPAND);
    expect(test.fades).toEqual([
      {
        element: part(root, '[data-bar-backdrop]'),
        opacity: [1, 0],
        timing: EXPAND,
      },
      {
        element: part(root, '[data-bar-label]'),
        opacity: [0, 1],
        timing: { duration: 0.3, delay: 0.15, ease: EASE_QUART_OUT },
      },
    ]);
    expect(LABEL_IN.delay).toBe(0.15);
  });

  it('goes back in 0.35 s quart-out, after the label has faded out first', async () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.fades.length = 0;
    test.moves.length = 0;
    test.report(false);
    // Only the label fades at first: nothing has moved and the layout is still the settled one.
    expect(test.fades).toEqual([
      {
        element: part(root, '[data-bar-label]'),
        opacity: [1, 0],
        timing: LABEL_OUT,
      },
    ]);
    expect(test.moves).toEqual([]);
    expect(stateOf(root)).toBe('settled');
    // When the label is gone the bar moves and the frame comes back.
    test.ends[test.ends.length - 1]?.();
    await flush();
    expect(test.moves).toHaveLength(1);
    expect(test.moves[0]?.timing).toBe(COLLAPSE);
    expect(COLLAPSE).toEqual({ duration: 0.35, ease: EASE_QUART_OUT });
    expect(stateOf(root)).toBe('stuck');
    expect(test.fades[1]).toEqual({
      element: part(root, '[data-bar-backdrop]'),
      opacity: [1, 1],
      timing: COLLAPSE,
    });
  });

  it('starts the fade of the label from where it is', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.fades.length = 0;
    part(root, '[data-bar-label]').style.opacity = '0.4';
    part(root, '[data-bar-backdrop]').style.opacity = '0.3';
    test.report(false);
    expect(test.fades[0]?.opacity).toEqual([0.4, 0]);
  });

  it('starts the frame coming back from the opacity it has', async () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.report(false);
    part(root, '[data-bar-backdrop]').style.opacity = '0.3';
    test.ends[test.ends.length - 1]?.();
    await flush();
    const frame = test.fades.find(
      (fade) =>
        fade.element === part(root, '[data-bar-backdrop]') &&
        fade.timing === COLLAPSE,
    );
    expect(frame?.opacity).toEqual([0.3, 1]);
  });

  it('does not wait for a label that is already gone', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.fades.length = 0;
    test.moves.length = 0;
    part(root, '[data-bar-label]').style.opacity = '0.02';
    test.report(false);
    expect(test.moves).toHaveLength(1);
    expect(test.moves[0]?.timing).toBe(COLLAPSE);
    expect(stateOf(root)).toBe('stuck');
    expect(test.fades.map((f) => f.element)).toEqual([
      part(root, '[data-bar-backdrop]'),
    ]);
  });

  it('ends the fade of the label that is coming in when the bar goes back at once, so it cannot run on in the compact layout', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    // The expansion's label fade is the second one started (the frame's is the first).
    const labelFade = test.fades.findIndex(
      (fade) => fade.element === part(root, '[data-bar-label]'),
    );
    part(root, '[data-bar-label]').style.opacity = '0.01';
    test.report(false);
    expect(test.cancels[labelFade]).toHaveBeenCalledTimes(1);
    expect(part(root, '[data-bar-label]').style.opacity).toBe('');
    expect(stateOf(root)).toBe('stuck');
  });

  it('waits for a label that is just above the limit', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.moves.length = 0;
    part(root, '[data-bar-label]').style.opacity = '0.03';
    test.report(false);
    expect(test.moves).toEqual([]);
  });

  it('brings the label back where it is when the bar is asked to settle again before it moved', async () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.moves.length = 0;
    test.report(false);
    const fadeOut = test.ends.length - 1;
    part(root, '[data-bar-label]').style.opacity = '0.5';
    test.report(true);
    // The label goes back to 1 from where it is, with no delay, and the bar never moved.
    const back = test.fades[test.fades.length - 1];
    expect(back?.element).toBe(part(root, '[data-bar-label]'));
    expect(back?.opacity).toEqual([0.5, 1]);
    expect(back?.timing).toEqual({ ...LABEL_IN, delay: 0 });
    expect(test.cancels[fadeOut]).toHaveBeenCalled();
    // The first fade ending late does not start the move back.
    test.ends[fadeOut]?.();
    await flush();
    expect(test.moves).toEqual([]);
    expect(stateOf(root)).toBe('settled');
  });

  it('does not start the move back when a newer request replaced it', async () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.moves.length = 0;
    test.report(false);
    const fadeOut = test.ends.length - 1;
    test.report(true);
    test.report(false);
    // Two fades of the label now: only the latest one may start the move.
    test.ends[fadeOut]?.();
    await flush();
    expect(test.moves).toEqual([]);
    test.ends[test.ends.length - 1]?.();
    await flush();
    expect(test.moves).toHaveLength(1);
  });

  it('settles again from the middle of a move back: the label starts from nothing', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.report(false);
    part(root, '[data-bar-label]').style.opacity = '0';
    // The move back is under way: the layout is the compact one.
    root
      .querySelector('[data-product-bar]')
      ?.setAttribute('data-bar-state', 'stuck');
    test.fades.length = 0;
    test.moves.length = 0;
    test.report(true);
    expect(test.moves[0]?.timing).toBe(EXPAND);
    expect(test.fades.find((f) => f.timing === LABEL_IN)?.opacity).toEqual([
      0, 1,
    ]);
  });

  it('ignores a report that repeats the state it already has', () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    const moves = test.moves.length;
    const fades = test.fades.length;
    test.report(true);
    test.report(true);
    expect(test.moves).toHaveLength(moves);
    expect(test.fades).toHaveLength(fades);
  });

  it('switches at once, with no fade, for a visitor who asked for reduced motion', () => {
    const root = makeRoot();
    const test = makeEnv({ reducedMotion: () => true });
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    expect(stateOf(root)).toBe('settled');
    test.report(false);
    expect(stateOf(root)).toBe('stuck');
    expect(test.moves.map((m) => m.timing)).toEqual([undefined, undefined]);
    expect(test.fades).toEqual([]);
  });

  it('switches at once on a screen that is not a phone', () => {
    const root = makeRoot();
    const test = makeEnv({ phone: () => false });
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    expect(stateOf(root)).toBe('settled');
    expect(test.moves.map((m) => m.timing)).toEqual([undefined]);
  });

  it('ends a fade that is running when it switches at once', () => {
    const root = makeRoot();
    let reduced = false;
    const test = makeEnv({ reducedMotion: () => reduced });
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    reduced = true;
    part(root, '[data-bar-label]').style.opacity = '0.5';
    part(root, '[data-bar-backdrop]').style.opacity = '0.5';
    test.report(false);
    expect(test.cancels[0]).toHaveBeenCalled();
    expect(test.cancels[1]).toHaveBeenCalled();
    expect(part(root, '[data-bar-label]').style.opacity).toBe('');
    expect(part(root, '[data-bar-backdrop]').style.opacity).toBe('');
  });

  it('removes the inline opacity of a fade when it ends', async () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    part(root, '[data-bar-label]').style.opacity = '0.7';
    test.ends[1]?.();
    await flush();
    expect(part(root, '[data-bar-label]').style.opacity).toBe('');
  });

  it('keeps the inline opacity of a newer fade when an older one ends', async () => {
    const root = makeRoot();
    const test = makeEnv();
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.report(false);
    // The label has two fades now: the one of the expansion (ends[1]) was replaced by the one going out.
    part(root, '[data-bar-label]').style.opacity = '0.7';
    test.ends[1]?.();
    await flush();
    expect(part(root, '[data-bar-label]').style.opacity).toBe('0.7');
  });

  it('carries on when a fade cannot start', () => {
    const root = makeRoot();
    const test = makeEnv({
      fade: () => {
        throw new Error('no animations here');
      },
    });
    initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    expect(stateOf(root)).toBe('settled');
    test.report(false);
    // With no fade to wait for, the move back starts at once.
    expect(stateOf(root)).toBe('stuck');
  });

  it('stops watching and ends what moves when it is torn down', () => {
    const root = makeRoot();
    const test = makeEnv();
    const stop = initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.moves.length = 0;
    part(root, '[data-bar-label]').style.opacity = '0.5';
    stop();
    expect(test.stop).toHaveBeenCalledTimes(1);
    expect(test.cancels.every((cancel) => cancel.mock.calls.length > 0)).toBe(
      true,
    );
    expect(part(root, '[data-bar-label]').style.opacity).toBe('');
    expect(test.moves).toHaveLength(1);
    expect(test.moves[0]?.timing).toBeUndefined();
  });

  it('a fade that ends after teardown does not start the move back', async () => {
    const root = makeRoot();
    const test = makeEnv();
    const stop = initBuyBar(root, test.env);
    test.report(false);
    test.report(true);
    test.moves.length = 0;
    test.report(false);
    stop();
    test.moves.length = 0;
    test.ends[test.ends.length - 1]?.();
    await flush();
    expect(test.moves).toEqual([]);
  });
});

describe('initBuyBar with the real defaults', () => {
  function stubObserver() {
    const watched: { options: IntersectionObserverInit | undefined }[] = [];
    let callback: IntersectionObserverCallback = () => undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();
    class FakeObserver {
      constructor(
        cb: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        callback = cb;
        watched.push({ options });
      }
      observe = observe;
      disconnect = disconnect;
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    return {
      watched,
      observe,
      disconnect,
      report: (...flags: boolean[]) =>
        callback(
          flags.map((isIntersecting) => ({
            isIntersecting,
          })) as IntersectionObserverEntry[],
          {} as IntersectionObserver,
        ),
    };
  }

  it('watches both markers with one IntersectionObserver: any one coming on screen settles the bar, any one leaving shrinks it', () => {
    const root = makeRoot();
    const observer = stubObserver();
    const moved: (MoveTiming | undefined)[] = [];
    const stop = initBuyBar(root, {
      scripting: () => true,
      move: (_parts, change, timing) => {
        moved.push(timing);
        change();
        return Promise.resolve();
      },
    });
    expect(observer.watched).toHaveLength(1);
    expect(observer.observe.mock.calls).toEqual([
      [part(root, '[data-bar-marker="land"]')],
      [part(root, '[data-bar-marker="leave"]')],
    ]);
    // The first report has both markers, and one of them is on screen.
    observer.report(true, false);
    expect(stateOf(root)).toBe('settled');
    expect(moved[0]).toBeUndefined();
    // Later reports have only the marker that changed.
    observer.report(false);
    expect(stateOf(root)).toBe('stuck');
    observer.report(true);
    expect(stateOf(root)).toBe('settled');
    stop();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
  });

  it('ignores a report with no entries', () => {
    const root = makeRoot();
    const observer = stubObserver();
    initBuyBar(root, { scripting: () => true });
    observer.report();
    expect(stateOf(root)).toBe('stuck');
  });

  it('keeps the compact row on a page with no IntersectionObserver', () => {
    const root = makeRoot();
    vi.stubGlobal('IntersectionObserver', undefined);
    const stop = initBuyBar(root, { scripting: () => true });
    expect(stateOf(root)).toBe('stuck');
    expect(stop()).toBeUndefined();
  });

  it('reads scripting, the phone and the reduced-motion preference from matchMedia', () => {
    const root = makeRoot();
    const observer = stubObserver();
    const asked: string[] = [];
    vi.stubGlobal('matchMedia', (query: string) => {
      asked.push(query);
      return { matches: true };
    });
    const moves: (MoveTiming | undefined)[] = [];
    initBuyBar(root, {
      move: (_parts, change, timing) => {
        moves.push(timing);
        change();
        return Promise.resolve();
      },
    });
    observer.report(false);
    observer.report(true);
    // Reduced motion matches, so the second report switches at once.
    expect(moves).toEqual([undefined]);
    expect(asked).toEqual([
      '(scripting: enabled)',
      PHONE_QUERY,
      '(prefers-reduced-motion: reduce)',
    ]);
  });

  it('does nothing where the stylesheet does not draw the compact layouts: the labeled bar is left alone', () => {
    const root = makeRoot();
    const observer = stubObserver();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query !== '(scripting: enabled)',
    }));
    const moves: (MoveTiming | undefined)[] = [];
    const stop = initBuyBar(root, {
      move: (_parts, change, timing) => {
        moves.push(timing);
        change();
        return Promise.resolve();
      },
    });
    // Nothing is watched, so no report can fade the label or the frame, or move a part.
    expect(observer.observe).not.toHaveBeenCalled();
    expect(moves).toEqual([]);
    expect(stateOf(root)).toBe('stuck');
    expect(stop()).toBeUndefined();
  });

  it('does not watch the marker when the scripting check says no', () => {
    const root = makeRoot();
    const test = makeEnv({ scripting: () => false });
    initBuyBar(root, test.env);
    test.report(true);
    expect(test.moves).toEqual([]);
    expect(test.fades).toEqual([]);
    expect(stateOf(root)).toBe('stuck');
  });

  it('treats a page with no matchMedia as one that does not draw the compact layouts', () => {
    const root = makeRoot();
    const observer = stubObserver();
    vi.stubGlobal('matchMedia', undefined);
    initBuyBar(root);
    expect(observer.observe).not.toHaveBeenCalled();
  });
});
