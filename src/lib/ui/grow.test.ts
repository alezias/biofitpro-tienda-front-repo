// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initGrow, LINE, LINGER_MS } from './grow';

type Callback = (entries: IntersectionObserverEntry[]) => void;

/** The observers the module makes, by their root margin: the line, and the bottom edge of the screen. */
let observers: { margin: string; callback: Callback; seen: Set<Element> }[] =
  [];
let reduced = false;

/** Tells the elements that the observer watches that they are in its area, or out of it. */
function report(
  which: 'line' | 'edge',
  ids: string[],
  isIntersecting = true,
): void {
  const observer = observers.find(
    ({ margin }) => margin.includes(`-${LINE}%`) === (which === 'line'),
  );
  observer?.callback(
    ids
      .map((id) => document.getElementById(id)!)
      .filter((target) => observer.seen.has(target))
      .map(
        (target) =>
          ({ target, isIntersecting }) as unknown as IntersectionObserverEntry,
      ),
  );
}

function endAnimation(target: Element, animationName: string): void {
  target.dispatchEvent(
    Object.assign(new Event('animationend', { bubbles: true }), {
      animationName,
    }),
  );
}

function place(id: string, top: number): void {
  const el = document.getElementById(id)!;
  Object.defineProperty(el, 'offsetTop', { value: top, configurable: true });
  el.getBoundingClientRect = () => new DOMRect(0, top, 100, 100);
}

const state = (id: string) =>
  document.getElementById(id)?.getAttribute('data-grow-state');

beforeEach(() => {
  observers = [];
  reduced = false;
  vi.useFakeTimers();
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query === '(prefers-reduced-motion: reduce)',
  }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      seen = new Set<Element>();
      constructor(callback: Callback, { rootMargin }: { rootMargin: string }) {
        observers.push({ margin: rootMargin, callback, seen: this.seen });
      }
      observe(el: Element): void {
        this.seen.add(el);
      }
      unobserve(el: Element): void {
        this.seen.delete(el);
      }
    },
  );
  document.body.innerHTML = `<p id="seen" data-grow></p>
    <div id="a" data-grow></div><ul id="b" data-grow></ul>`;
  place('seen', 100);
  place('a', 900);
  place('b', 900);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

describe('initGrow', () => {
  it('makes only what is below the screen wait', () => {
    initGrow();
    expect([state('seen'), state('a'), state('b')]).toEqual([
      null,
      'waiting',
      'waiting',
    ]);
  });

  it('grows the blocks that reach the line one after the other', () => {
    initGrow();
    report('line', ['a', 'b']);
    expect([state('a'), state('b')]).toEqual(['growing', 'growing']);
    expect(document.getElementById('b')?.style.cssText).toContain('100ms');
  });

  it('grows an element that stays at the edge of the screen', () => {
    initGrow();
    report('edge', ['a']);
    vi.advanceTimersByTime(LINGER_MS - 1);
    expect(state('a')).toBe('waiting');
    vi.advanceTimersByTime(1);
    expect(state('a')).toBe('growing');
  });

  it('shows an element a jump has passed at full size, with no animation', () => {
    initGrow();
    place('a', -500);
    report('line', ['a']);
    expect(state('a')).toBe('done');
  });

  it('leaves what is on screen alone on a page opened further down', () => {
    vi.stubGlobal('scrollY', 500);
    place('b', 1400);
    initGrow();
    expect([state('a'), state('b')]).toEqual([null, 'waiting']);
  });

  it('leaves the block alone that holds what the address names', () => {
    document.getElementById('a')!.innerHTML = '<p id="faq-envios"></p>';
    window.location.hash = '#faq-envios';
    initGrow();
    expect([state('a'), state('b')]).toEqual([null, 'waiting']);
  });

  it('does not grow an element that leaves the screen before the wait is over', () => {
    initGrow();
    report('edge', ['a']);
    vi.advanceTimersByTime(LINGER_MS - 1);
    report('edge', ['a'], false);
    vi.advanceTimersByTime(LINGER_MS);
    expect(state('a')).toBe('waiting');
  });

  it('is done when its own growth ends, not when something inside it stops moving', () => {
    document.getElementById('a')!.innerHTML = '<span id="inside"></span>';
    initGrow();
    report('line', ['a']);
    endAnimation(document.getElementById('inside')!, 'grow');
    endAnimation(document.getElementById('a')!, 'other');
    expect(state('a')).toBe('growing');
    endAnimation(document.getElementById('a')!, 'grow');
    expect(state('a')).toBe('done');
  });

  it('does nothing with reduced motion', () => {
    reduced = true;
    initGrow();
    expect(state('a')).toBeNull();
  });
});
