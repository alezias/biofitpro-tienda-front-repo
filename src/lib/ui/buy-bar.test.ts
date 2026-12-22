// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MoveTiming } from '../motion/layout-move';
import { EASE_EXPO_OUT, EASE_QUART_OUT } from '../motion/presets';
import {
  type BuyBarEnv,
  COLLAPSE,
  EXPAND,
  type FadeTiming,
  initBuyBar,
  LABEL_IN,
  LABEL_OUT,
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
});
