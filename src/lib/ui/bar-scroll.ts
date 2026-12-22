/**
 * Brings the inline search bar up under the sticky site header when its field takes focus, on a phone.
 * Below `xl` the bar sits above the title band, so the keyboard and the results can cover it. The bar's
 * top goes to the header's height plus a gap, through `scroll-margin-top`, so the browser scrolls it there.
 * Desktop and a bar already in its place do nothing. The decisions are plain functions; the DOM part takes
 * its environment as an argument, so a test can stand in for the window.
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

/** What the scroll reads from the page: the window's width, the motion setting, the visual viewport and focus. */
export interface BarScrollEnv {
  readonly viewportWidth: () => number;
  readonly reduceMotion: () => boolean;
  /** The visual viewport, whose `resize` fires when the keyboard opens; null where there is none. */
  readonly visual: EventTarget | null;
  /** Whether the field still has focus. */
  readonly focused: () => boolean;
}

/** The environment of the page the script runs in. */
export function barScrollEnv(field: HTMLElement): BarScrollEnv {
  return {
    viewportWidth: () => window.innerWidth,
    reduceMotion: () =>
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    visual: window.visualViewport,
    focused: () => document.activeElement === field,
  };
}

/**
 * Runs after the field takes focus. On a phone, it scrolls the bar to its place under the header, at once.
 * Then it does the same once more on the first resize of the visual viewport, which is when the keyboard
 * opens and the browser may have moved the page. The second run only happens while the field still has
 * focus.
 */
export function scrollBarUnderHeader(
  bar: HTMLElement,
  header: HTMLElement,
  env: BarScrollEnv,
): void {
  const place = (): void => {
    if (!isBelowXl(env.viewportWidth())) return;
    const headerHeight = header.getBoundingClientRect().height;
    if (!barNeedsScroll(bar.getBoundingClientRect().top, headerHeight)) return;
    bar.style.scrollMarginTop = `${headerHeight + GAP_PX}px`;
    bar.scrollIntoView({
      block: 'start',
      behavior: env.reduceMotion() ? 'instant' : 'smooth',
    });
  };
  place();
  env.visual?.addEventListener(
    'resize',
    () => {
      if (env.focused()) place();
    },
    { once: true },
  );
}
