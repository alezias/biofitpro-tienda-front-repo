// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOTION_FLAG_CLASS, MOTION_PREHIDE_SCRIPT } from './prehide';

/** Runs the head script against the document element. */
function runScript(): void {
  new Function(MOTION_PREHIDE_SCRIPT)();
}

const ORIGINAL_ANIMATE = Object.getOwnPropertyDescriptor(
  Element.prototype,
  'animate',
);

beforeEach(() => {
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value: () => ({}),
  });
});

afterEach(() => {
  if (ORIGINAL_ANIMATE)
    Object.defineProperty(Element.prototype, 'animate', ORIGINAL_ANIMATE);
  else Reflect.deleteProperty(Element.prototype, 'animate');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.className = '';
});

describe('the head script', () => {
  it('sets the flag when scripting, the observer and animations exist and motion is allowed', () => {
    vi.stubGlobal('IntersectionObserver', class {});
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    runScript();
    expect(document.documentElement.classList.contains(MOTION_FLAG_CLASS)).toBe(
      true,
    );
  });

  it('asks about reduced motion with the right query', () => {
    vi.stubGlobal('IntersectionObserver', class {});
    const matchMedia = vi.fn(() => ({ matches: true }));
    vi.stubGlobal('matchMedia', matchMedia);
    runScript();
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(document.documentElement.classList.contains(MOTION_FLAG_CLASS)).toBe(
      false,
    );
  });

  it('leaves the flag off without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    delete (globalThis as { IntersectionObserver?: unknown })
      .IntersectionObserver;
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    runScript();
    expect(document.documentElement.classList.contains(MOTION_FLAG_CLASS)).toBe(
      false,
    );
  });

  it('leaves the flag off without the Web Animations API', () => {
    vi.stubGlobal('IntersectionObserver', class {});
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    Reflect.deleteProperty(Element.prototype, 'animate');
    runScript();
    expect(document.documentElement.classList.contains(MOTION_FLAG_CLASS)).toBe(
      false,
    );
  });

  it('removes the flag after 3 s, and not before', () => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', class {});
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    runScript();
    vi.advanceTimersByTime(2999);
    expect(document.documentElement.classList.contains(MOTION_FLAG_CLASS)).toBe(
      true,
    );
    vi.advanceTimersByTime(1);
    expect(document.documentElement.classList.contains(MOTION_FLAG_CLASS)).toBe(
      false,
    );
  });

  it('swallows an error and leaves the flag off', () => {
    vi.stubGlobal('IntersectionObserver', class {});
    vi.stubGlobal('matchMedia', () => {
      throw new Error('blocked');
    });
    expect(runScript).not.toThrow();
    expect(document.documentElement.classList.contains(MOTION_FLAG_CLASS)).toBe(
      false,
    );
  });

  it('is the flag name the stylesheet hides', () => {
    expect(MOTION_FLAG_CLASS).toBe('js-motion');
  });
});
