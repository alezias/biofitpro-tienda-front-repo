// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  type BarScrollEnv,
  barNeedsScroll,
  barScrollEnv,
  isBelowXl,
  scrollBarUnderHeader,
} from './bar-scroll';

/** A header of 65 px puts the bar's place at 73 px: the height plus the 8 px gap. */
const HEADER_HEIGHT = 65;

describe('barNeedsScroll', () => {
  it('is false at the place under the header, which is its height plus 8', () => {
    expect(barNeedsScroll(73, HEADER_HEIGHT)).toBe(false);
  });

  it('is false within 8 px either way of the place', () => {
    expect(barNeedsScroll(65, HEADER_HEIGHT)).toBe(false);
    expect(barNeedsScroll(81, HEADER_HEIGHT)).toBe(false);
  });

  it('is true one pixel past the tolerance, above or below', () => {
    expect(barNeedsScroll(82, HEADER_HEIGHT)).toBe(true);
    expect(barNeedsScroll(64, HEADER_HEIGHT)).toBe(true);
  });

  it('is true for the bar at its place on the page, far below the header', () => {
    expect(barNeedsScroll(145, HEADER_HEIGHT)).toBe(true);
  });
});

describe('isBelowXl', () => {
  it('is true on phones and tablets', () => {
    expect(isBelowXl(390)).toBe(true);
    expect(isBelowXl(1279)).toBe(true);
  });

  it('is false from 1280 px, the xl breakpoint', () => {
    expect(isBelowXl(1280)).toBe(false);
    expect(isBelowXl(1366)).toBe(false);
  });
});

/** An element whose rect is set by the test, and whose `scrollIntoView` is a spy. */
function boxAt(top: number, height: number): HTMLElement {
  const el = document.createElement('div');
  const rect = vi.spyOn(el, 'getBoundingClientRect');
  rect.mockReturnValue({ top, height, bottom: top + height } as DOMRect);
  Object.assign(el, { scrollIntoView: vi.fn() });
  return el;
}

/** Moves the element's rect, as a scroll would. */
function moveTo(el: HTMLElement, top: number, height: number): void {
  vi.mocked(el.getBoundingClientRect).mockReturnValue({
    top,
    height,
    bottom: top + height,
  } as DOMRect);
}

/** An environment with a spy for the window scroll; the test sets what else it needs. */
function envWith(overrides: Partial<BarScrollEnv> = {}): BarScrollEnv {
  return {
    viewportWidth: () => 390,
    scrollBy: vi.fn(),
    visual: null,
    panOffset: () => 0,
    focused: () => true,
    ...overrides,
  };
}

describe('scrollBarUnderHeader', () => {
  it('scrolls the window so the bar lands 8 px under the header', () => {
    const bar = boxAt(145, 48);
    const env = envWith();
    scrollBarUnderHeader(bar, boxAt(0, HEADER_HEIGHT), env);
    expect(env.scrollBy).toHaveBeenCalledTimes(1);
    expect(env.scrollBy).toHaveBeenCalledWith(145 - (HEADER_HEIGHT + 8));
  });

  it('leaves the bar alone from xl up, where it sits in the band', () => {
    const bar = boxAt(184, 48);
    const env = envWith({ viewportWidth: () => 1366 });
    scrollBarUnderHeader(bar, boxAt(0, HEADER_HEIGHT), env);
    expect(env.scrollBy).not.toHaveBeenCalled();
  });

  it('leaves the bar alone when it is already in its place', () => {
    const bar = boxAt(73, 48);
    const env = envWith();
    scrollBarUnderHeader(bar, boxAt(0, HEADER_HEIGHT), env);
    expect(env.scrollBy).not.toHaveBeenCalled();
  });

  it('does nothing more when there is no visual viewport', () => {
    const bar = boxAt(145, 48);
    const header = boxAt(0, HEADER_HEIGHT);
    const env = envWith();
    scrollBarUnderHeader(bar, header, env);
    expect(env.scrollBy).toHaveBeenCalledTimes(1);
    expect(header.scrollIntoView).not.toHaveBeenCalled();
  });

  describe('when the visual viewport resizes while the field has focus', () => {
    it('does nothing when the visual viewport is not panned', () => {
      const bar = boxAt(73, 48);
      const header = boxAt(0, HEADER_HEIGHT);
      const visual = new EventTarget();
      const env = envWith({ visual, panOffset: () => 0 });
      scrollBarUnderHeader(bar, header, env);
      visual.dispatchEvent(new Event('resize'));
      expect(header.scrollIntoView).not.toHaveBeenCalled();
      expect(env.scrollBy).not.toHaveBeenCalled();
    });

    it('scrolls the header into view once, then places the bar again', () => {
      const bar = boxAt(73, 48);
      const header = boxAt(0, HEADER_HEIGHT);
      const visual = new EventTarget();
      const env = envWith({ visual, panOffset: () => 72 });
      scrollBarUnderHeader(bar, header, env);
      expect(env.scrollBy).not.toHaveBeenCalled();
      moveTo(bar, 145, 48);
      visual.dispatchEvent(new Event('resize'));
      expect(header.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(header.scrollIntoView).toHaveBeenCalledWith({
        block: 'start',
        behavior: 'instant',
      });
      expect(env.scrollBy).toHaveBeenCalledTimes(1);
      expect(env.scrollBy).toHaveBeenCalledWith(145 - (HEADER_HEIGHT + 8));
    });

    it('corrects the pan but leaves a bar that is in its place', () => {
      const bar = boxAt(73, 48);
      const header = boxAt(0, HEADER_HEIGHT);
      const visual = new EventTarget();
      const env = envWith({ visual, panOffset: () => 72 });
      scrollBarUnderHeader(bar, header, env);
      visual.dispatchEvent(new Event('resize'));
      expect(header.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(env.scrollBy).not.toHaveBeenCalled();
    });

    it('corrects again when a later resize finds it panned again', () => {
      const bar = boxAt(73, 48);
      const header = boxAt(0, HEADER_HEIGHT);
      const visual = new EventTarget();
      let pan = 72;
      scrollBarUnderHeader(
        bar,
        header,
        envWith({ visual, panOffset: () => pan }),
      );
      visual.dispatchEvent(new Event('resize'));
      pan = 0;
      visual.dispatchEvent(new Event('resize'));
      pan = 30;
      visual.dispatchEvent(new Event('resize'));
      expect(header.scrollIntoView).toHaveBeenCalledTimes(2);
    });
  });

  it('leaves a panned visual viewport alone from xl up', () => {
    const bar = boxAt(184, 48);
    const header = boxAt(0, HEADER_HEIGHT);
    const visual = new EventTarget();
    const add = vi.spyOn(visual, 'addEventListener');
    const env = envWith({
      visual,
      viewportWidth: () => 1366,
      panOffset: () => 72,
    });
    scrollBarUnderHeader(bar, header, env);
    visual.dispatchEvent(new Event('resize'));
    expect(add).not.toHaveBeenCalled();
    expect(header.scrollIntoView).not.toHaveBeenCalled();
    expect(env.scrollBy).not.toHaveBeenCalled();
  });

  it('leaves a panned visual viewport alone when the window grows to xl while focused', () => {
    const bar = boxAt(73, 48);
    const header = boxAt(0, HEADER_HEIGHT);
    const visual = new EventTarget();
    let width = 390;
    scrollBarUnderHeader(
      bar,
      header,
      envWith({ visual, viewportWidth: () => width, panOffset: () => 72 }),
    );
    width = 1366;
    visual.dispatchEvent(new Event('resize'));
    expect(header.scrollIntoView).not.toHaveBeenCalled();
  });

  it('drops its listener at the first resize after focus has gone', () => {
    const bar = boxAt(73, 48);
    const header = boxAt(0, HEADER_HEIGHT);
    const visual = new EventTarget();
    let focused = true;
    scrollBarUnderHeader(
      bar,
      header,
      envWith({ visual, panOffset: () => 72, focused: () => focused }),
    );
    focused = false;
    visual.dispatchEvent(new Event('resize'));
    focused = true;
    visual.dispatchEvent(new Event('resize'));
    expect(header.scrollIntoView).not.toHaveBeenCalled();
  });

  it('keeps one listener per bar when the field takes focus again', () => {
    const bar = boxAt(73, 48);
    const header = boxAt(0, HEADER_HEIGHT);
    const visual = new EventTarget();
    const env = envWith({ visual, panOffset: () => 72 });
    scrollBarUnderHeader(bar, header, env);
    scrollBarUnderHeader(bar, header, env);
    visual.dispatchEvent(new Event('resize'));
    expect(header.scrollIntoView).toHaveBeenCalledTimes(1);
  });
});

describe('barScrollEnv', () => {
  it('reports focus on the field it was given', () => {
    const field = document.createElement('input');
    document.body.append(field);
    const env = barScrollEnv(field);
    expect(env.focused()).toBe(false);
    field.focus();
    expect(env.focused()).toBe(true);
    field.blur();
    expect(env.focused()).toBe(false);
    field.remove();
  });

  it('scrolls the window by the given pixels, at once', () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    barScrollEnv(document.createElement('input')).scrollBy(72);
    expect(scrollBy).toHaveBeenCalledWith({
      top: 72,
      left: 0,
      behavior: 'instant',
    });
    scrollBy.mockRestore();
  });

  it('reads the pan from the visual viewport, and is 0 without one', () => {
    const field = document.createElement('input');
    vi.stubGlobal('visualViewport', { offsetTop: 36 });
    expect(barScrollEnv(field).panOffset()).toBe(36);
    vi.stubGlobal('visualViewport', null);
    expect(barScrollEnv(field).panOffset()).toBe(0);
    vi.unstubAllGlobals();
  });
});
