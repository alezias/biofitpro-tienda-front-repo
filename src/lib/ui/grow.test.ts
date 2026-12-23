// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initGrow, LINE, LINGER_MS } from './grow';

type Callback = (entries: IntersectionObserverEntry[]) => void;

/** The observers the module makes, by their root margin: the line, and the bottom edge of the screen. */
let observers: { margin: string; callback: Callback }[] = [];
let reduced = false;

function report(which: 'line' | 'edge', ...ids: string[]): void {
  const observer = observers.find(
    ({ margin }) => margin.includes(`-${LINE}%`) === (which === 'line'),
  );
  observer?.callback(
    ids.map(
      (id) =>
        ({
          target: document.getElementById(id),
          isIntersecting: true,
        }) as unknown as IntersectionObserverEntry,
    ),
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
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: Callback, { rootMargin }: { rootMargin: string }) {
        observers.push({ margin: rootMargin, callback });
      }
      observe(): void {}
      unobserve(): void {}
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
    report('line', 'a', 'b');
    expect([state('a'), state('b')]).toEqual(['growing', 'growing']);
    expect(document.getElementById('b')?.style.cssText).toContain('100ms');
  });

  it('grows an element that stays at the edge of the screen', () => {
    initGrow();
    report('edge', 'a');
    vi.advanceTimersByTime(LINGER_MS - 1);
    expect(state('a')).toBe('waiting');
    vi.advanceTimersByTime(1);
    expect(state('a')).toBe('growing');
  });

  it('shows an element a jump has passed at full size, with no animation', () => {
    initGrow();
    place('a', -500);
    report('line', 'a');
    expect(state('a')).toBe('done');
  });

  it('does nothing with reduced motion', () => {
    reduced = true;
    initGrow();
    expect(state('a')).toBeNull();
  });
});
