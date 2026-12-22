/**
 * The compact buy bar of the product page, on a phone. Stuck to the bottom of the screen it is one short row
 * with a round WhatsApp button; in its own place in the page it is the labeled bar, with "Pedir por
 * WhatsApp" on its own row.
 *
 * The script only says which of the two the bar is (`data-bar-state`: `stuck` or `settled`); the "buy bar"
 * rules in global.css draw them and animate from one to the other. It changes at the bottom edge of the
 * screen. On the way down to the edge it looks ahead by the scroll speed, so a hard flick has the change well
 * under way when the bar lands. The bar is the same height in both states, so nothing around it moves and the
 * script never feeds back into what it measures.
 *
 * A visitor who asked for reduced motion gets the switch at once, with no look-ahead.
 */

/** Settled to stuck: how close to the bottom edge the bar's place is, in CSS pixels, with no speed. */
export const EDGE = 12;

/** The look-ahead is the distance the page covers in this many milliseconds at the current speed. */
const LOOK_AHEAD_MS = 100;

/** The longest look-ahead, in CSS pixels. */
const MAX_LOOK_AHEAD = 260;

/** Stuck to settled: how far above the edge, in CSS pixels, the bar's place is before it counts as lifted. */
const LIFT = 4;

/** A change of direction travels this far, in CSS pixels, before it changes the state. */
const TURN = 12;

/**
 * With no movement for this long, in milliseconds, a bar that changed early and stopped short changes back, if
 * it stopped more than `EDGE + TURN` above the edge. Closer than that it stays, so a slow drag that pauses
 * there does not change it twice.
 */
export const STOPPED_AFTER = 200;

/** The scroll speed is read over the movements of the last milliseconds. */
const SPEED_WINDOW = 100;

/** Two scroll events can arrive a millisecond apart; a speed is never read over less than a frame. */
const FRAME = 16;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * The media feature the stylesheet gates the compact layouts on. A browser without it keeps the labeled bar its
 * classes give it, so the script must leave that bar alone too.
 */
const SCRIPTING_QUERY = '(scripting: enabled)';

type BarState = 'stuck' | 'settled';

export interface BarPlace {
  state: BarState;
  /**
   * Where a change of direction is measured from: the gap closest to the edge since the bar stuck, or the
   * furthest from it since the bar settled.
   */
  turn: number;
}

/**
 * The state for a `gap`, the distance from the bar's place in the page up to the bottom edge of the screen
 * (0 or less while the bar is stuck), moving toward the edge at `speed` px/ms (negative when moving away).
 */
export function nextPlace(
  { state, turn }: BarPlace,
  gap: number,
  speed: number,
): BarPlace {
  if (state === 'stuck') {
    const closest = Math.min(turn, gap);
    return gap > LIFT && gap - closest >= TURN
      ? { state: 'settled', turn: gap }
      : { state, turn: closest };
  }
  const furthest = Math.max(turn, gap);
  const ahead = Math.min(MAX_LOOK_AHEAD, Math.max(0, speed) * LOOK_AHEAD_MS);
  return gap <= 0 || (gap <= EDGE + ahead && furthest - gap >= TURN)
    ? { state: 'stuck', turn: gap }
    : { state, turn: furthest };
}

/** What the bar reads from the page; a test replaces each of them. */
export interface BuyBarEnv {
  /** Calls `onChange` on every scroll, resize and change of the page's height. Returns a function that stops. */
  watch: (onChange: () => void) => () => void;
  /** How far the page is scrolled, in CSS pixels. */
  scrollY: () => number;
  /** A clock in milliseconds. */
  now: () => number;
  /** Whether the browser applies the compact layouts (the stylesheet gates them on scripting being enabled). */
  scripting: () => boolean;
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

const REAL: BuyBarEnv = {
  watch: watchPage,
  scrollY: () => window.scrollY,
  now: () => performance.now(),
  scripting: () => matches(SCRIPTING_QUERY),
  reducedMotion: () => matches(REDUCED_MOTION_QUERY),
};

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
  // An empty mark right after the bar: where the bar's bottom is in the page. It does not stick.
  const land = root.querySelector<HTMLElement>('[data-bar-land]');
  if (!bar || !land) return () => undefined;
  const env: BuyBarEnv = { ...REAL, ...overrides };
  if (!env.scripting()) return () => undefined;

  const gapNow = (): number =>
    window.innerHeight - land.getBoundingClientRect().top;

  let gap = gapNow();
  let place: BarPlace = {
    state: gap <= EDGE ? 'stuck' : 'settled',
    turn: gap,
  };
  let samples = [{ y: env.scrollY(), t: env.now() }];
  let stopped: ReturnType<typeof setTimeout> | undefined;

  const draw = (next: BarPlace): void => {
    place = next;
    if (bar.dataset.barState !== next.state) bar.dataset.barState = next.state;
  };
  draw(place);
  // The first position is drawn without an animation: the styles are read before animating is turned on.
  void bar.offsetWidth;
  bar.dataset.barAnimate = '';

  const stop = env.watch(() => {
    const y = env.scrollY();
    const next = gapNow();
    const last = samples[samples.length - 1];
    if (next === gap && y === last?.y) return;
    gap = next;
    const t = env.now();
    samples = samples.filter((sample) => t - sample.t <= SPEED_WINDOW);
    // Read from the scroll position, not the gap: a resize or a layout change is not speed.
    const from = samples[0];
    const speed =
      from && !env.reducedMotion()
        ? (from.y - y) / Math.max(FRAME, t - from.t)
        : 0;
    samples.push({ y, t });
    draw(nextPlace(place, gap, speed));
    clearTimeout(stopped);
    if (place.state === 'stuck' && gap > EDGE + TURN) {
      stopped = setTimeout(
        () => draw({ state: 'settled', turn: gap }),
        STOPPED_AFTER,
      );
    }
  });

  return () => {
    stop();
    clearTimeout(stopped);
    delete bar.dataset.barAnimate;
    bar.dataset.barState = 'stuck';
  };
}
