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

function envWith(overrides: Partial<BarScrollEnv> = {}): BarScrollEnv {
  return {
    viewportWidth: () => 390,
    reduceMotion: () => false,
    visual: null,
    focused: () => true,
    ...overrides,
  };
}

describe('scrollBarUnderHeader', () => {
  it('scrolls the bar to its place under the header, smoothly, with the margin set', () => {
    const bar = boxAt(145, 48);
    const header = boxAt(0, HEADER_HEIGHT);
    scrollBarUnderHeader(bar, header, envWith());
    expect(bar.style.scrollMarginTop).toBe('73px');
    expect(bar.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(bar.scrollIntoView).toHaveBeenCalledWith({
      block: 'start',
      behavior: 'smooth',
    });
  });

  it('scrolls instantly when the visitor asks for reduced motion', () => {
    const bar = boxAt(145, 48);
    scrollBarUnderHeader(
      bar,
      boxAt(0, HEADER_HEIGHT),
      envWith({ reduceMotion: () => true }),
    );
    expect(bar.scrollIntoView).toHaveBeenCalledWith({
      block: 'start',
      behavior: 'instant',
    });
  });

  it('leaves the bar alone from xl up, where it sits in the band', () => {
    const bar = boxAt(184, 48);
    scrollBarUnderHeader(
      bar,
      boxAt(0, HEADER_HEIGHT),
      envWith({ viewportWidth: () => 1366 }),
    );
    expect(bar.scrollIntoView).not.toHaveBeenCalled();
    expect(bar.style.scrollMarginTop).toBe('');
  });

  it('leaves the bar alone when it is already in its place', () => {
    const bar = boxAt(73, 48);
    scrollBarUnderHeader(bar, boxAt(0, HEADER_HEIGHT), envWith());
    expect(bar.scrollIntoView).not.toHaveBeenCalled();
  });

  it('runs once more on the first resize of the visual viewport, while focused', () => {
    const bar = boxAt(145, 48);
    const visual = new EventTarget();
    scrollBarUnderHeader(bar, boxAt(0, HEADER_HEIGHT), envWith({ visual }));
    expect(bar.scrollIntoView).toHaveBeenCalledTimes(1);
    visual.dispatchEvent(new Event('resize'));
    expect(bar.scrollIntoView).toHaveBeenCalledTimes(2);
    visual.dispatchEvent(new Event('resize'));
    expect(bar.scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it('does not run on a resize after focus has gone', () => {
    const bar = boxAt(145, 48);
    const visual = new EventTarget();
    scrollBarUnderHeader(
      bar,
      boxAt(0, HEADER_HEIGHT),
      envWith({ visual, focused: () => false }),
    );
    visual.dispatchEvent(new Event('resize'));
    expect(bar.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('checks the place again on the resize, so a bar already there is left alone', () => {
    const bar = boxAt(145, 48);
    const visual = new EventTarget();
    scrollBarUnderHeader(bar, boxAt(0, HEADER_HEIGHT), envWith({ visual }));
    moveTo(bar, 73, 48);
    visual.dispatchEvent(new Event('resize'));
    expect(bar.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('runs only once when there is no visual viewport', () => {
    const bar = boxAt(145, 48);
    scrollBarUnderHeader(bar, boxAt(0, HEADER_HEIGHT), envWith());
    expect(bar.scrollIntoView).toHaveBeenCalledTimes(1);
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
});
