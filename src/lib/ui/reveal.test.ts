// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  initReveal,
  type IntersectionObserverFactory,
  REVEAL_PENDING,
  REVEAL_SHOWN,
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

function entry(
  target: Element,
  isIntersecting: boolean,
): IntersectionObserverEntry {
  return { target, isIntersecting } as IntersectionObserverEntry;
}

function rect(top: number): DOMRect {
  return {
    x: 0,
    y: top,
    top,
    left: 0,
    right: 100,
    bottom: top + 100,
    width: 100,
    height: 100,
    toJSON: () => ({}),
  };
}

/** Places an element below the visible viewport so the reveal leaves it pending. */
function offscreen(element: HTMLElement): HTMLElement {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    rect(window.innerHeight + 100),
  );
  return element;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('initReveal', () => {
  it('marks every target pending and observes each until it enters the screen', () => {
    const root = document.createElement('div');
    const first = offscreen(document.createElement('section'));
    first.setAttribute('data-reveal', '');
    const second = offscreen(document.createElement('section'));
    second.setAttribute('data-reveal', '');
    const other = document.createElement('div');
    root.append(first, second, other);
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

  it('shows a target once when it intersects and ignores reports for it afterwards', () => {
    const root = document.createElement('div');
    const target = offscreen(document.createElement('section'));
    target.setAttribute('data-reveal', '');
    root.append(target);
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
    const root = document.createElement('div');
    const first = offscreen(document.createElement('section'));
    const second = offscreen(document.createElement('section'));
    first.setAttribute('data-reveal', '');
    second.setAttribute('data-reveal', '');
    root.append(first, second);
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

  it('shows every target and observes nothing when reduced motion is requested', () => {
    const root = document.createElement('div');
    const first = document.createElement('section');
    first.setAttribute('data-reveal', '');
    const second = document.createElement('section');
    second.setAttribute('data-reveal', 'pending');
    root.append(first, second);
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: true });

    expect(state.constructed).toBe(0);
    expect(state.observed).toEqual([]);
    expect(first.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
    expect(second.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
  });

  it('shows every target at once where the browser has no IntersectionObserver', () => {
    const root = document.createElement('div');
    const target = document.createElement('section');
    target.setAttribute('data-reveal', '');
    root.append(target);

    initReveal({ root, Observer: null, reducedMotion: false });

    expect(target.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
  });

  it('does nothing when there are no marked targets', () => {
    const root = document.createElement('div');
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });

    expect(state.constructed).toBe(0);
    expect(state.observed).toEqual([]);
  });

  it('leaves a target already in the viewport visible and observes only the rest', () => {
    const root = document.createElement('div');
    const onscreen = document.createElement('section');
    onscreen.setAttribute('data-reveal', '');
    vi.spyOn(onscreen, 'getBoundingClientRect').mockReturnValue(
      rect(window.innerHeight - 100),
    );
    const below = offscreen(document.createElement('section'));
    below.setAttribute('data-reveal', '');
    root.append(onscreen, below);
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });

    expect(state.constructed).toBe(1);
    expect(state.observed).toEqual([below]);
    expect(onscreen.getAttribute('data-reveal')).toBe('');
    expect(below.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
  });

  it('does not create an observer when every target is already in the viewport', () => {
    const root = document.createElement('div');
    const target = document.createElement('section');
    target.setAttribute('data-reveal', '');
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(
      rect(window.innerHeight - 100),
    );
    root.append(target);
    const { Observer, state } = fakeObserver();

    initReveal({ root, Observer, reducedMotion: false });

    expect(state.constructed).toBe(0);
    expect(state.observed).toEqual([]);
    expect(target.getAttribute('data-reveal')).toBe('');
  });

  it('uses the document root by default', () => {
    const target = offscreen(document.createElement('section'));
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
    const root = document.createElement('div');
    const target = offscreen(document.createElement('section'));
    target.setAttribute('data-reveal', '');
    root.append(target);
    const { Observer, state } = fakeObserver();
    vi.stubGlobal('IntersectionObserver', Observer);

    initReveal({ root, reducedMotion: false });

    expect(state.constructed).toBe(1);
    expect(state.observed).toEqual([target]);
    expect(target.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
  });

  it('reads the reduced-motion preference from matchMedia by default', () => {
    const root = document.createElement('div');
    const target = document.createElement('section');
    target.setAttribute('data-reveal', '');
    root.append(target);
    const { Observer, state } = fakeObserver();
    const matchMedia = vi
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList);

    initReveal({ root, Observer });

    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(state.constructed).toBe(0);
    expect(target.getAttribute('data-reveal')).toBe(REVEAL_SHOWN);
  });

  it('observes when matchMedia reports no reduced-motion preference', () => {
    const root = document.createElement('div');
    const target = offscreen(document.createElement('section'));
    target.setAttribute('data-reveal', '');
    root.append(target);
    const { Observer, state } = fakeObserver();
    const matchMedia = vi
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: false } as MediaQueryList);

    initReveal({ root, Observer });

    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(state.constructed).toBe(1);
    expect(target.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
  });

  it('treats a missing reduced-motion query as no preference', () => {
    const root = document.createElement('div');
    const target = offscreen(document.createElement('section'));
    target.setAttribute('data-reveal', '');
    root.append(target);
    const { Observer, state } = fakeObserver();
    const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: undefined,
    });

    try {
      initReveal({ root, Observer });
      expect(state.constructed).toBe(1);
      expect(target.getAttribute('data-reveal')).toBe(REVEAL_PENDING);
    } finally {
      if (original) Object.defineProperty(window, 'matchMedia', original);
      else Reflect.deleteProperty(window, 'matchMedia');
    }
  });
});
