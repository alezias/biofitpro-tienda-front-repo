// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type IntersectionObserverFactory,
  initTouchPrefetch,
  NO_HOVER_QUERY,
  TOUCH_PREFETCH_SELECTOR,
} from './touch-prefetch';

type Callback = (entries: IntersectionObserverEntry[]) => void;

/** A fake observer that keeps its callback and records what the module does to it. */
function fakeObserver() {
  const state: {
    constructed: number;
    callback: Callback | undefined;
    observed: Element[];
    unobserved: Element[];
  } = {
    constructed: 0,
    callback: undefined,
    observed: [],
    unobserved: [],
  };
  const Observer = class {
    constructor(callback: Callback) {
      state.constructed += 1;
      state.callback = callback;
    }
    observe(target: Element) {
      state.observed.push(target);
    }
    unobserve(target: Element) {
      state.unobserved.push(target);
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

const MARKUP = `
  <header><nav><a href="/tienda/" data-astro-prefetch="hover">Tienda</a></nav></header>
  <main>
    <nav id="chips">
      <a id="c1" href="/tienda/proteinas/" data-astro-prefetch="hover">Proteínas</a>
      <a id="c2" href="/tienda/creatinas/" data-astro-prefetch="hover">Creatinas</a>
      <a id="plain" href="/tienda/gomitas/">Gomitas</a>
      <a id="tap" href="/tienda/fibras/" data-astro-prefetch="tap">Fibras</a>
    </nav>
    <div><a id="card" href="/producto/a/" data-astro-prefetch="hover">Producto</a></div>
  </main>`;

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('initTouchPrefetch', () => {
  it('watches only the hover-marked links of navs inside main', () => {
    document.body.innerHTML = MARKUP;
    const { Observer, state } = fakeObserver();
    initTouchPrefetch(vi.fn(), { Observer, noHover: true });
    expect(state.observed.map((el) => el.id)).toEqual(['c1', 'c2']);
    expect(TOUCH_PREFETCH_SELECTOR).toBe(
      'main nav a[data-astro-prefetch="hover"]',
    );
  });

  it('prefetches a link when it comes into view, once, and stops watching it', () => {
    document.body.innerHTML = MARKUP;
    const { Observer, state } = fakeObserver();
    const prefetch = vi.fn();
    initTouchPrefetch(prefetch, { Observer, noHover: true });
    const [c1, c2] = state.observed;
    state.callback?.([entry(c1!, true), entry(c2!, false)]);
    expect(prefetch.mock.calls).toEqual([[(c1 as HTMLAnchorElement).href]]);
    expect(prefetch.mock.calls[0]?.[0]).toBe(
      'http://localhost:3000/tienda/proteinas/',
    );
    expect(state.unobserved).toEqual([c1]);
  });

  it('does nothing on a screen that can hover', () => {
    document.body.innerHTML = MARKUP;
    const { Observer, state } = fakeObserver();
    initTouchPrefetch(vi.fn(), { Observer, noHover: false });
    expect(state.constructed).toBe(0);
  });

  it('does nothing when the browser has no IntersectionObserver', () => {
    document.body.innerHTML = MARKUP;
    const prefetch = vi.fn();
    expect(() =>
      initTouchPrefetch(prefetch, { Observer: null, noHover: true }),
    ).not.toThrow();
    expect(prefetch).not.toHaveBeenCalled();
  });

  it('uses the browser IntersectionObserver when no Observer is given', () => {
    document.body.innerHTML = MARKUP;
    const { Observer, state } = fakeObserver();
    vi.stubGlobal('IntersectionObserver', Observer);
    const prefetch = vi.fn();
    initTouchPrefetch(prefetch, { noHover: true });
    expect(state.observed.map((el) => el.id)).toEqual(['c1', 'c2']);
    state.callback?.([entry(state.observed[0]!, true)]);
    expect(prefetch).toHaveBeenCalledTimes(1);
  });

  it('does nothing without an Observer option when the browser has none', () => {
    document.body.innerHTML = MARKUP;
    vi.stubGlobal('IntersectionObserver', undefined);
    const prefetch = vi.fn();
    expect(() => initTouchPrefetch(prefetch, { noHover: true })).not.toThrow();
    expect(prefetch).not.toHaveBeenCalled();
  });

  it('reads the hover media query when noHover is not given', () => {
    document.body.innerHTML = MARKUP;
    const queries: string[] = [];
    vi.stubGlobal('matchMedia', (query: string) => {
      queries.push(query);
      return { matches: true };
    });
    const { Observer, state } = fakeObserver();
    initTouchPrefetch(vi.fn(), { Observer });
    expect(queries).toEqual([NO_HOVER_QUERY]);
    expect(state.observed).toHaveLength(2);
  });

  it('treats a missing matchMedia as a screen that can hover', () => {
    document.body.innerHTML = MARKUP;
    vi.stubGlobal('matchMedia', undefined);
    const { Observer, state } = fakeObserver();
    initTouchPrefetch(vi.fn(), { Observer });
    expect(state.constructed).toBe(0);
  });

  it('watches the links under the given root only', () => {
    document.body.innerHTML = MARKUP;
    const { Observer, state } = fakeObserver();
    initTouchPrefetch(vi.fn(), {
      Observer,
      noHover: true,
      root: document.createElement('div'),
    });
    expect(state.observed).toEqual([]);
  });
});
