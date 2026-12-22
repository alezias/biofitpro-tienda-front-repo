/**
 * Brings the inline search bar up under the sticky site header when its field takes focus, on a phone.
 * Below `xl` the bar sits above the title band, so the keyboard and the results can cover it. The bar's
 * top goes to the header's height plus a gap, by an instant scroll of the window, so the bar is already in
 * place when the keyboard opens and the browser has no reason to pan the visual viewport. If it pans
 * anyway (the header then looks cut off), the pan is undone and the bar is placed again. Desktop and a bar
 * already in its place do nothing. The decisions are plain functions; the DOM part takes its environment
 * as an argument, so a test can stand in for the window.
 */

/** The gap between the bottom of the sticky header and the top of the bar, in CSS pixels. */
const GAP_PX = 8;

/** A bar this close to its place is left where it is. */
const TOLERANCE_PX = 8;

/** The width from which the bar sits in the title band (the `xl` breakpoint, 80rem). */
const XL_WIDTH_PX = 1280;

/** Whether the bar's top is further than the tolerance from its place under a header of this height. */
export function barNeedsScroll(barTop: number, headerHeight: number): boolean {
  return Math.abs(barTop - (headerHeight + GAP_PX)) > TOLERANCE_PX;
}

/** Whether the viewport is below `xl`, where the bar is above the band. */
export function isBelowXl(viewportWidth: number): boolean {
  return viewportWidth < XL_WIDTH_PX;
}

/** What the scroll reads from the page and does to it. */
export interface BarScrollEnv {
  readonly viewportWidth: () => number;
  /** Scrolls the window (the layout viewport) down by this many pixels, at once. */
  readonly scrollBy: (pixels: number) => void;
  /** The visual viewport, whose `resize` fires when the keyboard opens; null where there is none. */
  readonly visual: EventTarget | null;
  /** How far the visual viewport is panned below the top of the layout viewport; 0 when it is not. */
  readonly panOffset: () => number;
  /** Whether the field still has focus. */
  readonly focused: () => boolean;
}

/** The environment of the page the script runs in. */
export function barScrollEnv(field: HTMLElement): BarScrollEnv {
  return {
    viewportWidth: () => window.innerWidth,
    scrollBy: (pixels) =>
      window.scrollBy({ top: pixels, left: 0, behavior: 'instant' }),
    visual: window.visualViewport,
    panOffset: () => window.visualViewport?.offsetTop ?? 0,
    focused: () => document.activeElement === field,
  };
}

/** The resize listener each bar has now, so a new focus replaces it instead of adding a second one. */
const listeners = new WeakMap<HTMLElement, () => void>();

/**
 * Runs after the field takes focus. On a phone, it scrolls the window so the bar is at its place under
 * the header, at once. Then, on each resize of the visual viewport while the field has focus (the keyboard
 * opening), if the visual viewport is panned below the top of the page, it scrolls the header into view,
 * which undoes the pan, and places the bar again. Scrolling the window alone does not undo the pan, and
 * scrolling the bar into view again does not either. From xl up there is no listener, and the pan is left
 * alone. The listener goes at the first resize after the field
 * loses focus.
 */
export function scrollBarUnderHeader(
  bar: HTMLElement,
  header: HTMLElement,
  env: BarScrollEnv,
): void {
  const place = (): void => {
    if (!isBelowXl(env.viewportWidth())) return;
    const headerHeight = header.getBoundingClientRect().height;
    const barTop = bar.getBoundingClientRect().top;
    if (!barNeedsScroll(barTop, headerHeight)) return;
    env.scrollBy(barTop - (headerHeight + GAP_PX));
  };
  place();
  const visual = env.visual;
  if (visual === null || !isBelowXl(env.viewportWidth())) return;
  listeners.get(bar)?.();
  const stop = (): void => {
    visual.removeEventListener('resize', onResize);
    listeners.delete(bar);
  };
  const onResize = (): void => {
    if (!env.focused()) {
      stop();
      return;
    }
    if (!isBelowXl(env.viewportWidth()) || env.panOffset() <= 0) return;
    header.scrollIntoView({ block: 'start', behavior: 'instant' });
    place();
  };
  visual.addEventListener('resize', onResize);
  listeners.set(bar, stop);
}
