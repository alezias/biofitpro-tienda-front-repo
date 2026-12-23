// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type BarPlace,
  type BuyBarEnv,
  EDGE,
  initBuyBar,
  nextPlace,
  STOPPED_AFTER,
  TOP_REST,
  timing,
} from './buy-bar';

/** The place after a run of gaps, all at one speed. */
function follow(gaps: number[], speed = 0): BarPlace['state'][] {
  const [first = 0, ...rest] = gaps;
  let place: BarPlace = {
    state: first <= EDGE ? 'stuck' : 'settled',
    turn: first,
  };
  return rest.map((gap) => {
    place = nextPlace(place, gap, speed, 780);
    return place.state;
  });
}

describe('timing', () => {
  it('blends from the slow change into the fast one with no step', () => {
    expect(timing(0.6)).toEqual({
      time: '340ms',
      ease: 'cubic-bezier(0.4, 0.05, 0.2, 1)',
    });
    expect(timing(1.01).time).toBe('340ms');
    expect(timing(-1.6).time).toBe('270ms');
    expect(timing(2.5)).toEqual({
      time: '200ms',
      ease: 'cubic-bezier(0.2, 0.55, 0.3, 1)',
    });
  });
});

describe('nextPlace', () => {
  it('changes at the bottom edge on a slow drag, both ways', () => {
    expect(follow([200, 120, 40, 20, 11])).toEqual([
      'settled',
      'settled',
      'settled',
      'stuck',
    ]);
    expect(follow([-100, -2, 3, 8])).toEqual(['stuck', 'stuck', 'settled']);
  });

  it('keeps the short look-ahead up to 1 px/ms', () => {
    expect(follow([600, 113], 1)).toEqual(['settled']);
    expect(follow([600, 112], 1)).toEqual(['stuck']);
  });

  it('starts much earlier on a flick, up to a share of the screen', () => {
    expect(follow([900, 470], 2.6)).toEqual(['stuck']);
    expect(follow([900, 490], 20)).toEqual(['settled']);
  });

  it('changes back before the lift only on a fast scroll, and waits for a turn back to stick again', () => {
    expect(follow([-500, -100], -1)).toEqual(['stuck']);
    expect(follow([-500, -100], -2.5)).toEqual(['settled']);
    let place: BarPlace = { state: 'settled', turn: -100 };
    place = nextPlace(place, -60, 0, 780);
    expect(place.state).toBe('settled');
    expect(nextPlace(place, -75, 0, 780).state).toBe('stuck');
  });

  it('takes no speed away from the edge as look-ahead', () => {
    expect(follow([100, 80], -2)).toEqual(['settled']);
  });

  it('keeps its state while a finger trembles at the edge', () => {
    expect(follow([200, 8, 16, 7, 15])).toEqual([
      'stuck',
      'stuck',
      'stuck',
      'stuck',
    ]);
    expect(follow([-50, 14, 6, 12, 4])).toEqual([
      'settled',
      'settled',
      'settled',
      'settled',
    ]);
  });
});

const BAR_HTML = `
  <div data-product-order>
    <div data-product-bar="compact" data-bar-state="stuck"><div data-quantity></div><span data-bar-glyph></span><span data-bar-short></span></div>
    <div data-bar-land></div>
  </div>`;

/** An order box whose bar's place ends `gap` px above the bottom edge of the screen, and a fake environment. */
function setUp(gap: number, overrides: Partial<BuyBarEnv> = {}) {
  document.body.innerHTML = BAR_HTML;
  const root = document.querySelector('[data-product-order]') as HTMLElement;
  const bar = root.querySelector('[data-product-bar]') as HTMLElement;
  const at = { gap, y: 1000, t: 0 };
  const land = root.querySelector('[data-bar-land]') as HTMLElement;
  land.getBoundingClientRect = () =>
    ({ top: window.innerHeight - at.gap }) as DOMRect;
  let change: () => void = () => undefined;
  const stop = vi.fn();
  const env: BuyBarEnv = {
    watch: (onChange) => {
      change = onChange;
      return stop;
    },
    scrollY: () => at.y,
    now: () => at.t,
    scripting: () => true,
    reducedMotion: () => false,
    phone: () => true,
    ...overrides,
  };
  return {
    root,
    env,
    bar,
    stop,
    state: () => bar.dataset.barState,
    animates: () => bar.dataset.barAnimate !== undefined,
    /** Scrolls back up by `by` px in one frame, which brings the bar's place that much closer to the edge. */
    up: (by: number) => {
      at.gap -= by;
      at.y -= by;
      at.t += 16;
      change();
    },
  };
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('initBuyBar', () => {
  it('draws where the page was opened, and stops watching when asked', () => {
    const page = setUp(300);
    const stop = initBuyBar(page.root, page.env);
    expect([page.state(), page.animates()]).toEqual(['settled', true]);
    stop();
    expect(page.stop).toHaveBeenCalledTimes(1);
    expect([page.state(), page.animates()]).toEqual(['stuck', false]);
  });

  it('changes early on a fast approach and changes back once when it stops short', () => {
    vi.useFakeTimers();
    const page = setUp(900);
    initBuyBar(page.root, page.env);
    page.up(40);
    page.up(40);
    page.up(40);
    expect(page.state()).toBe('settled');
    page.up(400);
    expect(page.state()).toBe('stuck');
    vi.advanceTimersByTime(STOPPED_AFTER);
    expect(page.state()).toBe('settled');
  });

  it('stays stuck when the page goes on to the edge after an early change', () => {
    vi.useFakeTimers();
    const page = setUp(900);
    initBuyBar(page.root, page.env);
    page.up(40);
    page.up(40);
    page.up(40);
    page.up(400);
    page.up(400);
    vi.advanceTimersByTime(STOPPED_AFTER);
    expect(page.state()).toBe('stuck');
  });

  it('sticks again when a fast scroll down stops before the lift', () => {
    vi.useFakeTimers();
    const page = setUp(-300);
    initBuyBar(page.root, page.env);
    expect(page.state()).toBe('stuck');
    for (let step = 0; step < 5; step += 1) page.up(-50);
    expect(page.state()).toBe('settled');
    vi.advanceTimersByTime(STOPPED_AFTER);
    expect(page.state()).toBe('stuck');
  });

  it('holds back the overscroll stretch until the page has rested at the top', () => {
    vi.useFakeTimers();
    const page = setUp(500);
    const marked = () => 'pageScrolled' in document.documentElement.dataset;
    initBuyBar(page.root, page.env);
    expect(marked()).toBe(true);
    page.up(1000);
    expect(marked()).toBe(true);
    vi.advanceTimersByTime(TOP_REST);
    expect(marked()).toBe(false);
  });

  it('keeps holding the stretch back when the page leaves the top before the rest is over', () => {
    vi.useFakeTimers();
    const page = setUp(500);
    initBuyBar(page.root, page.env);
    page.up(1000);
    page.up(-50);
    vi.advanceTimersByTime(TOP_REST);
    expect('pageScrolled' in document.documentElement.dataset).toBe(true);
  });

  it('has no look-ahead for a visitor who asked for reduced motion', () => {
    const page = setUp(500, { reducedMotion: () => true });
    initBuyBar(page.root, page.env);
    page.up(200);
    page.up(200);
    expect(page.state()).toBe('settled');
    page.up(100);
    expect(page.state()).toBe('stuck');
  });

  it('leaves the labeled bar alone where the compact layouts are not drawn', () => {
    const page = setUp(300, { scripting: () => false });
    initBuyBar(page.root, page.env);
    expect([page.state(), page.animates()]).toEqual(['stuck', false]);
  });

  it('takes what a state does not show out of reach and of the names, and only on a phone', () => {
    const page = setUp(300);
    const part = (name: string) =>
      page.bar.querySelector(`[${name}]`) as Element;
    const outOfReach = () => [
      part('data-quantity').hasAttribute('inert'),
      part('data-bar-glyph').getAttribute('aria-hidden'),
      part('data-bar-short').getAttribute('aria-hidden'),
    ];
    const stop = initBuyBar(page.root, page.env);
    expect(outOfReach()).toEqual([false, null, 'true']);
    stop();
    expect(outOfReach()).toEqual([true, 'true', null]);

    const wide = setUp(300, { phone: () => false });
    initBuyBar(wide.root, wide.env);
    expect(wide.bar.querySelectorAll('[inert], [aria-hidden]')).toHaveLength(0);
  });

  it('takes the picker out of reach with the change itself, and gives it back past the phone width', () => {
    let phone = true;
    const page = setUp(100, { phone: () => phone });
    const inert = () =>
      page.bar.querySelector('[data-quantity]')?.hasAttribute('inert');
    initBuyBar(page.root, page.env);
    expect(inert()).toBe(false);
    page.up(120);
    expect([page.state(), inert()]).toEqual(['stuck', true]);
    phone = false;
    page.up(1);
    expect(inert()).toBe(false);
  });

  it('follows the real scroll events', () => {
    const page = setUp(300);
    const stop = initBuyBar(page.root, { scripting: () => true });
    expect(page.state()).toBe('settled');
    const land = page.root.querySelector('[data-bar-land]') as HTMLElement;
    land.getBoundingClientRect = () => ({ top: window.innerHeight }) as DOMRect;
    window.dispatchEvent(new Event('scroll'));
    expect(page.state()).toBe('stuck');
    stop();
  });
});
