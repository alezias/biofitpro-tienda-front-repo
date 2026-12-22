// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type BuyBarEnv,
  barProgress,
  initBuyBar,
  MORPH_RANGE,
} from './buy-bar';

const BAR_HTML = `
  <div data-product-order>
    <div data-product-bar="compact" data-bar-state="stuck"></div>
    <div data-bar-strip><span data-bar-land></span></div>
  </div>`;

/** An order box whose compact row lands `gap` px above the bottom edge of the screen. */
function makeRoot(gap: number) {
  document.body.innerHTML = BAR_HTML;
  const root = document.querySelector('[data-product-order]') as HTMLElement;
  const place = { gap };
  const land = root.querySelector('[data-bar-land]') as HTMLElement;
  land.getBoundingClientRect = () =>
    ({ bottom: window.innerHeight - place.gap }) as DOMRect;
  const bar = root.querySelector('[data-product-bar]') as HTMLElement;
  return {
    root,
    place,
    progress: () => root.style.getPropertyValue('--bar-p'),
    state: () => bar.dataset.barState,
  };
}

/** A fake environment: the test moves the page, and the spring records what it is asked. */
function makeEnv(overrides: Partial<BuyBarEnv> = {}) {
  let change: () => void = () => undefined;
  const stop = vi.fn();
  const sets: number[] = [];
  const destroy = vi.fn();
  let update: (value: number) => void = () => undefined;
  const env: BuyBarEnv = {
    watch: (onChange) => {
      change = onChange;
      return stop;
    },
    spring: (_initial, onUpdate) => {
      update = onUpdate;
      return {
        set: (value) => sets.push(value),
        jump: () => undefined,
        destroy,
      };
    },
    scripting: () => true,
    phone: () => true,
    reducedMotion: () => false,
    ...overrides,
  };
  return {
    env,
    sets,
    stop,
    destroy,
    scroll: () => change(),
    update: (value: number) => update(value),
  };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('barProgress', () => {
  it('runs from the labeled bar to the compact row as the row comes down to the edge', () => {
    expect(barProgress(-500)).toBe(1);
    expect(barProgress(0)).toBe(1);
    expect(barProgress(MORPH_RANGE / 4)).toBe(0.75);
    expect(barProgress(MORPH_RANGE)).toBe(0);
    expect(barProgress(MORPH_RANGE + 500)).toBe(0);
  });
});

describe('initBuyBar', () => {
  it('draws the first position at once, springs to the next ones and draws what the spring says', () => {
    const page = makeRoot(MORPH_RANGE / 2);
    const test = makeEnv();
    const stop = initBuyBar(page.root, test.env);
    // Opened halfway: it starts in a full layout.
    expect([page.progress(), page.state()]).toEqual(['0', 'settled']);
    page.place.gap = MORPH_RANGE;
    test.scroll();
    expect(test.sets).toEqual([0]);
    test.update(0.5);
    expect([page.progress(), page.state()]).toEqual(['0.5', 'moving']);
    test.update(-0.01);
    expect([page.progress(), page.state()]).toEqual(['0', 'settled']);
    test.update(1);
    expect([page.progress(), page.state()]).toEqual(['1', 'stuck']);
    stop();
    expect(test.stop).toHaveBeenCalledTimes(1);
    expect(test.destroy).toHaveBeenCalledTimes(1);
    expect(page.progress()).toBe('');
  });

  it('finishes the change by itself when the page stops halfway', () => {
    vi.useFakeTimers();
    const page = makeRoot(MORPH_RANGE);
    const test = makeEnv();
    initBuyBar(page.root, test.env);
    page.place.gap = MORPH_RANGE / 2;
    test.scroll();
    vi.runAllTimers();
    expect(test.sets).toEqual([0.5, 0]);
    page.place.gap = MORPH_RANGE / 10;
    test.scroll();
    vi.runAllTimers();
    expect(test.sets).toEqual([0.5, 0, 0.9, 1]);
    vi.useRealTimers();
  });

  it('has only the two layouts, with no spring, for a visitor who asked for reduced motion', () => {
    const page = makeRoot(1);
    const test = makeEnv({ reducedMotion: () => true });
    initBuyBar(page.root, test.env);
    expect([page.progress(), page.state()]).toEqual(['0', 'settled']);
    page.place.gap = 0;
    test.scroll();
    expect([page.progress(), page.state()]).toEqual(['1', 'stuck']);
    expect(test.sets).toEqual([]);
  });

  it('leaves the labeled bar alone where the compact layouts are not drawn', () => {
    const page = makeRoot(MORPH_RANGE);
    const test = makeEnv({ scripting: () => false });
    initBuyBar(page.root, test.env);
    test.scroll();
    expect([page.progress(), page.state()]).toEqual(['', 'stuck']);
    expect(test.sets).toEqual([]);
  });

  it('follows the real scroll events with the real spring', async () => {
    const page = makeRoot(MORPH_RANGE);
    const stop = initBuyBar(page.root, {
      scripting: () => true,
      phone: () => true,
    });
    expect(page.progress()).toBe('0');
    page.place.gap = 0;
    window.dispatchEvent(new Event('scroll'));
    await expect.poll(page.progress, { timeout: 3000 }).toBe('1');
    stop();
  });
});
