// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  type Box,
  type MoveAnimateFn,
  type MoveFrames,
  moveFrames,
  moveLayout,
  stopMove,
  within,
} from './layout-move';
import { EASE_EXPO_OUT } from './presets';

const TIMING = { duration: 0.55, ease: EASE_EXPO_OUT };

const box = (x: number, y: number, width: number, height: number): Box => ({
  x,
  y,
  width,
  height,
});

/** Gives an element the box the page would measure for it; a function so the box can change with the layout. */
function measured(element: HTMLElement, read: () => Box): void {
  element.getBoundingClientRect = () => {
    const { x, y, width, height } = read();
    return { x, y, width, height } as DOMRect;
  };
}

interface Call {
  element: HTMLElement;
  frames: MoveFrames;
  timing: typeof TIMING;
}

/** A fake `animate` that records what it was asked and lets the test end or cancel each animation. */
function fakeAnimate() {
  const calls: Call[] = [];
  const cancels: ReturnType<typeof vi.fn>[] = [];
  const ends: (() => void)[] = [];
  const run: MoveAnimateFn = (element, frames, timing) => {
    calls.push({ element, frames, timing: timing as typeof TIMING });
    const cancel = vi.fn();
    cancels.push(cancel);
    let end: () => void = () => undefined;
    const finished = new Promise<void>((resolve) => {
      end = resolve;
    });
    ends.push(end);
    return { finished, cancel };
  };
  return { run, calls, cancels, ends };
}

describe('moveFrames', () => {
  it('is undefined for the same box', () => {
    expect(moveFrames(box(1, 2, 3, 4), box(1, 2, 3, 4))).toBeUndefined();
  });

  it('carries a box that only moved with a translate from the old place to none', () => {
    expect(moveFrames(box(30, 50, 10, 10), box(10, 20, 10, 10))).toEqual({
      transform: ['translate(20px, 30px)', 'translate(0px, 0px)'],
    });
  });

  it('moves up and left with negative offsets', () => {
    expect(moveFrames(box(0, 0, 10, 10), box(5, 7, 10, 10))).toEqual({
      transform: ['translate(-5px, -7px)', 'translate(0px, 0px)'],
    });
  });

  it('animates the real width and height, and leaves out one that did not change', () => {
    expect(moveFrames(box(0, 0, 48, 48), box(0, 0, 358, 48))).toEqual({
      width: ['48px', '358px'],
    });
    expect(moveFrames(box(0, 0, 48, 20), box(0, 0, 48, 60))).toEqual({
      height: ['20px', '60px'],
    });
  });

  it('never writes a scale', () => {
    const frames = moveFrames(box(0, 0, 48, 48), box(10, 10, 358, 90)) ?? {};
    expect(Object.keys(frames).sort()).toEqual([
      'height',
      'transform',
      'width',
    ]);
    expect(JSON.stringify(frames)).not.toContain('scale');
  });
});

describe('within', () => {
  it('measures the position from the origin and keeps the size', () => {
    expect(within(box(30, 40, 5, 6), box(10, 15, 100, 100))).toEqual(
      box(20, 25, 5, 6),
    );
  });
});

describe('moveLayout', () => {
  /** A box that is at `old` until `state.switched` and at `next` after. */
  function setup() {
    const state = { switched: false };
    const element = document.createElement('div');
    const old = box(100, 200, 48, 48);
    const next = box(10, 300, 358, 48);
    measured(element, () => (state.switched ? next : old));
    return { state, element, old, next };
  }

  it('measures, switches the layout, measures again and animates from the old box to the new one', async () => {
    const { state, element } = setup();
    const fake = fakeAnimate();
    const order: string[] = [];
    const done = moveLayout(
      [element],
      () => {
        order.push('change');
        state.switched = true;
      },
      TIMING,
      (el, frames, timing) => {
        order.push('animate');
        return fake.run(el, frames, timing);
      },
    );
    expect(order).toEqual(['change', 'animate']);
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.element).toBe(element);
    expect(fake.calls[0]?.timing).toEqual(TIMING);
    expect(fake.calls[0]?.frames).toEqual({
      transform: ['translate(90px, -100px)', 'translate(0px, 0px)'],
      width: ['48px', '358px'],
    });
    fake.ends[0]?.();
    await expect(done).resolves.toBeUndefined();
  });

  it('only switches the layout when there is no timing, and animates nothing', async () => {
    const { state, element } = setup();
    const fake = fakeAnimate();
    await moveLayout(
      [element],
      () => {
        state.switched = true;
      },
      undefined,
      fake.run,
    );
    expect(state.switched).toBe(true);
    expect(fake.calls).toEqual([]);
  });

  it('does not animate an element whose box did not change', () => {
    const element = document.createElement('div');
    measured(element, () => box(1, 2, 3, 4));
    const fake = fakeAnimate();
    void moveLayout([element], () => undefined, TIMING, fake.run);
    expect(fake.calls).toEqual([]);
  });

  it('leaves what it wrote inline when the move ends: nothing', async () => {
    const { state, element } = setup();
    const fake = fakeAnimate();
    const done = moveLayout(
      [element],
      () => {
        state.switched = true;
      },
      TIMING,
      (el, frames, timing) => {
        el.style.setProperty('width', '358px');
        el.style.setProperty('height', '48px');
        el.style.setProperty('transform', 'none');
        return fake.run(el, frames, timing);
      },
    );
    expect(element.style.width).toBe('358px');
    fake.ends[0]?.();
    await done;
    expect(element.style.width).toBe('');
    expect(element.style.height).toBe('');
    expect(element.style.transform).toBe('');
  });

  it('starts a new move from where the running one is: it reads the box before it stops the old animation', () => {
    const element = document.createElement('div');
    const log: string[] = [];
    let flipped = false;
    // While the first move runs, the element is on the screen at the middle of its path.
    measured(element, () => {
      log.push(`read:${element.style.width || 'none'}`);
      return flipped ? box(10, 300, 358, 48) : box(55, 250, 200, 48);
    });
    const first = fakeAnimate();
    // The first move is in progress: it wrote its width inline.
    element.style.setProperty('width', '200px');
    void moveLayout(
      [element],
      () => {
        flipped = true;
      },
      TIMING,
      first.run,
    );
    // Reset the log: the second call is the one under test.
    log.length = 0;
    element.style.setProperty('width', '200px');
    flipped = false;
    const second = fakeAnimate();
    void moveLayout(
      [element],
      () => {
        flipped = true;
      },
      TIMING,
      second.run,
    );
    // The first read saw the running animation's width; the animation was stopped before the second.
    expect(log[0]).toBe('read:200px');
    expect(log[1]).toBe('read:none');
    expect(second.calls[0]?.frames).toEqual({
      transform: ['translate(45px, -50px)', 'translate(0px, 0px)'],
      width: ['200px', '358px'],
    });
    // The move that was running was cancelled.
    expect(first.cancels[0]).toHaveBeenCalledTimes(1);
  });

  it('does not clear the styles of a newer move when an older one ends later', async () => {
    const { state, element } = setup();
    const first = fakeAnimate();
    void moveLayout(
      [element],
      () => {
        state.switched = true;
      },
      TIMING,
      first.run,
    );
    state.switched = false;
    const second = fakeAnimate();
    void moveLayout(
      [element],
      () => {
        state.switched = true;
      },
      TIMING,
      second.run,
    );
    element.style.setProperty('width', '77px');
    first.ends[0]?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(element.style.width).toBe('77px');
  });

  it('moves an element inside another one relative to it', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('span');
    outer.append(inner);
    const state = { switched: false };
    // The outer one moves 100 px left and the inner one stays at the same place inside it.
    measured(outer, () =>
      state.switched ? box(0, 0, 300, 50) : box(100, 0, 100, 50),
    );
    measured(inner, () =>
      state.switched ? box(20, 10, 22, 22) : box(120, 10, 22, 22),
    );
    const fake = fakeAnimate();
    void moveLayout(
      [outer, inner],
      () => {
        state.switched = true;
      },
      TIMING,
      fake.run,
    );
    const byElement = new Map(fake.calls.map((c) => [c.element, c.frames]));
    expect(byElement.get(outer)).toEqual({
      transform: ['translate(100px, 0px)', 'translate(0px, 0px)'],
      width: ['100px', '300px'],
    });
    // Inside the outer box the inner one is at 20 px both before and after, so it needs no move of its own.
    expect(byElement.has(inner)).toBe(false);
  });

  it('gives an inner element the difference of its place inside the outer box', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('span');
    outer.append(inner);
    const state = { switched: false };
    measured(outer, () =>
      state.switched ? box(0, 0, 300, 50) : box(100, 0, 100, 50),
    );
    // At first the inner one is 10 px inside the outer box, after it is 100 px inside it.
    measured(inner, () =>
      state.switched ? box(100, 10, 22, 22) : box(110, 10, 22, 22),
    );
    const fake = fakeAnimate();
    void moveLayout(
      [outer, inner],
      () => {
        state.switched = true;
      },
      TIMING,
      fake.run,
    );
    const byElement = new Map(fake.calls.map((c) => [c.element, c.frames]));
    expect(byElement.get(inner)).toEqual({
      transform: ['translate(-90px, 0px)', 'translate(0px, 0px)'],
    });
  });

  it('keeps the layout switched when the animation cannot start', () => {
    const { state, element } = setup();
    const run: MoveAnimateFn = () => {
      throw new Error('no animations here');
    };
    element.style.setProperty('width', '5px');
    void moveLayout(
      [element],
      () => {
        state.switched = true;
      },
      TIMING,
      run,
    );
    expect(state.switched).toBe(true);
    expect(element.style.width).toBe('');
  });

  it('runs with the real animate by default: the element gets a Web Animation with the transform keyframes', async () => {
    const element = document.createElement('div');
    const asked = vi.fn((_keyframes: unknown, _options: unknown) => ({
      finished: new Promise(() => undefined),
      cancel: () => undefined,
      set onfinish(_: unknown) {},
      effect: { getComputedTiming: () => ({ duration: 0 }) },
      commitStyles: () => undefined,
      pause: () => undefined,
      play: () => undefined,
      currentTime: 0,
      playbackRate: 1,
    }));
    // Motion tests its targets with instanceof EventTarget, and the Node global is not the one happy-dom's elements extend.
    vi.stubGlobal(
      'EventTarget',
      Object.getPrototypeOf(Node.prototype).constructor,
    );
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: asked,
    });
    try {
      let at = 0;
      measured(element, () => box(at, 0, 10, 10));
      void moveLayout(
        [element],
        () => {
          at = 40;
        },
        TIMING,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(asked).toHaveBeenCalledTimes(1);
      const [keyframes, options] = asked.mock.calls[0] ?? [];
      expect(JSON.stringify(keyframes)).toContain('translate(-40px, 0px)');
      expect((options as { duration: number }).duration).toBe(550);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
      vi.unstubAllGlobals();
    }
  });
});

describe('stopMove', () => {
  it('removes the inline width, height and transform and leaves other styles', () => {
    const element = document.createElement('div');
    element.style.setProperty('width', '1px');
    element.style.setProperty('height', '2px');
    element.style.setProperty('transform', 'translate(1px, 1px)');
    element.style.setProperty('color', 'red');
    stopMove(element);
    expect(element.getAttribute('style')).toBe('color: red;');
  });
});
