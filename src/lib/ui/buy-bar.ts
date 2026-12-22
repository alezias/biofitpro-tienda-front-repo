/**
 * The compact buy bar of the product page, on a phone. Stuck to the bottom of the screen it is one short row
 * with a round WhatsApp button; in its own place in the page it is the labeled bar, with "Pedir por
 * WhatsApp" on its own row.
 *
 * The scroll position drives the change between the two. A progress from 0 (labeled) to 1 (compact row) says
 * how close the row's place in the page is to the bottom edge of the screen: it starts to rise while the
 * labeled bar is still well above the edge and reaches 1 where the row lands and sticks. A spring follows that
 * progress, so a hard flick, which crosses the whole range in a few frames, still reads as one motion, and a
 * slow drag follows the finger. When the page stops halfway the bar finishes the change by itself, so it never
 * rests between the two layouts. The script only writes `--bar-p`; the "buy bar" rules in global.css draw
 * every part from it, and the bar and the strip under it always add up to the same height, so nothing below
 * them moves and the script never feeds back into what it measures.
 *
 * A visitor who asked for reduced motion gets the two layouts only, switched at once where the row lands.
 */
import { springValue } from 'motion';
import { PHONE_QUERY } from '../motion/presets';

/** The scroll distance, in CSS pixels, over which the labeled bar becomes the compact row. */
export const MORPH_RANGE = 220;

/** Critically damped (no bounce): soft enough to carry a flick on for about a quarter of a second. */
const SPRING = { stiffness: 700, damping: 53, mass: 1 };

/** How long the page is still, in milliseconds, before a bar left halfway finishes the change. */
const REST_AFTER = 120;

/**
 * The progress above which a bar left halfway becomes the compact row. Below it the whole labeled bar fits
 * above the bottom edge of the screen, so it grows back.
 */
const REST_COMPACT_FROM = 0.8;

/** A change of progress this small (about half a pixel) is rounding, not a scroll. */
const SAME_PLACE = 0.002;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * The media feature the stylesheet gates the compact layouts on. A browser without it keeps the labeled bar its
 * classes give it, so the script must leave that bar alone too.
 */
const SCRIPTING_QUERY = '(scripting: enabled)';

/** The part of a motion value the bar uses: `set` springs to a value, `jump` goes there at once. */
interface Spring {
  set: (value: number) => void;
  jump: (value: number) => void;
  destroy: () => void;
}

/** What the bar reads from the page and how it animates; a test replaces each of them. */
export interface BuyBarEnv {
  /** Calls `onChange` on every scroll, resize and change of the page's height. Returns a function that stops. */
  watch: (onChange: () => void) => () => void;
  /** A spring at `initial` that calls `onUpdate` with each new value. */
  spring: (initial: number, onUpdate: (value: number) => void) => Spring;
  /** Whether the browser applies the compact layouts (the stylesheet gates them on scripting being enabled). */
  scripting: () => boolean;
  /** Whether the screen is a phone (below md). */
  phone: () => boolean;
  /** Whether the visitor asked for reduced motion. */
  reducedMotion: () => boolean;
}

function matches(query: string): boolean {
  return (
    typeof window.matchMedia === 'function' && window.matchMedia(query).matches
  );
}

function watchPage(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true });
  window.addEventListener('resize', onChange);
  // Images, a variant change and the like move the bar's place without a scroll.
  const observer =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(onChange)
      : undefined;
  observer?.observe(document.body);
  return () => {
    window.removeEventListener('scroll', onChange);
    window.removeEventListener('resize', onChange);
    observer?.disconnect();
  };
}

function pageSpring(
  initial: number,
  onUpdate: (value: number) => void,
): Spring {
  const value = springValue(initial, SPRING);
  value.on('change', onUpdate);
  return value;
}

const REAL: BuyBarEnv = {
  watch: watchPage,
  spring: pageSpring,
  scripting: () => matches(SCRIPTING_QUERY),
  phone: () => matches(PHONE_QUERY),
  reducedMotion: () => matches(REDUCED_MOTION_QUERY),
};

/**
 * The progress for a gap between the bottom edge of the screen and the bottom of the compact row's place in
 * the page: 1 once the place is at or under the edge (the row is stuck), 0 from `MORPH_RANGE` above it.
 */
export function barProgress(gap: number): number {
  return Math.min(1, Math.max(0, 1 - gap / MORPH_RANGE));
}

/** The full layout a bar rests in when the page stops at a progress. */
function restProgress(progress: number): 0 | 1 {
  return progress >= REST_COMPACT_FROM ? 1 : 0;
}

function stateOf(progress: number): 'stuck' | 'settled' | 'moving' {
  if (progress >= 0.999) return 'stuck';
  return progress <= 0.001 ? 'settled' : 'moving';
}

/**
 * Wires the compact bar of one order box (the element with data-product-order). Does nothing when the box
 * has no compact bar, or when the browser does not draw the compact layouts. Returns a function that stops
 * watching and leaves the compact row.
 */
export function initBuyBar(
  root: HTMLElement,
  overrides: Partial<BuyBarEnv> = {},
): () => void {
  const bar = root.querySelector<HTMLElement>('[data-product-bar="compact"]');
  // A 1 px mark where the bottom of the compact row is when the bar is in its place; it does not stick.
  const land = root.querySelector<HTMLElement>('[data-bar-land]');
  if (!bar || !land) return () => undefined;
  const env: BuyBarEnv = { ...REAL, ...overrides };
  if (!env.scripting()) return () => undefined;

  const draw = (value: number): void => {
    const progress = Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;
    root.style.setProperty('--bar-p', String(progress));
    bar.dataset.barState = stateOf(progress);
  };

  const target = (): number =>
    barProgress(window.innerHeight - land.getBoundingClientRect().bottom);

  const first = env.reducedMotion()
    ? Math.floor(target())
    : restProgress(target());
  const spring = env.spring(first, draw);
  const place = (progress: number): void => {
    spring.jump(progress);
    draw(progress);
  };
  place(first);

  let rest: ReturnType<typeof setTimeout> | undefined;
  let last = target();
  const stop = env.watch(() => {
    const next = target();
    // The change of layout itself can report a resize; only a move of the bar's place counts.
    if (Math.abs(next - last) < SAME_PLACE) return;
    last = next;
    if (env.reducedMotion()) place(Math.floor(next));
    else if (!env.phone()) place(next);
    else {
      spring.set(next);
      clearTimeout(rest);
      rest = setTimeout(() => spring.set(restProgress(next)), REST_AFTER);
    }
  });

  return () => {
    stop();
    clearTimeout(rest);
    spring.destroy();
    root.style.removeProperty('--bar-p');
    bar.dataset.barState = 'stuck';
  };
}
