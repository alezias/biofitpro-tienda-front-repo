// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  type Box,
  type MoveAnimateFn,
  type MoveFrames,
  moveFrames,
  moveLayout,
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
  it('carries a box that only moved with a translate from the old place to none', () => {
    expect(moveFrames(box(30, 50, 10, 10), box(10, 20, 10, 10))).toEqual({
      transform: ['translate(20px, 30px)', 'translate(0px, 0px)'],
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
});
