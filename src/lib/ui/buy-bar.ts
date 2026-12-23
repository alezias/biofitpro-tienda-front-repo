/**
 * The compact buy bar of the product page, on a phone. Stuck to the bottom of the screen it is one short row,
 * the add button and a short WhatsApp button; in its own place in the page it is the labeled bar, with the
 * quantity picker and the long WhatsApp button on its own row.
 *
 * The script only says which of the two the bar is (`data-bar-state`: `stuck` or `settled`); the "buy bar"
 * rules in buy-bar.css draw them and animate from one to the other. It changes at the bottom edge of the
 * screen, looking ahead by the scroll speed. A slow or medium scroll gets a gentle change at the edge; from
 * about 1 px/ms it blends into an earlier, shorter one that starts fast, so a hard flick has it all but done
 * when the bar lands. The bar is the same height in both states, so nothing around it moves and the script never
 * feeds back into what it measures.
 *
 * It also holds back the browser's overscroll stretch on a page that is scrolled or moving, which would push the
 * stuck bar off the screen when a flick reaches the top. At rest at the top it lets go, so pull to refresh works.
 *
 * A visitor who asked for reduced motion gets the switch at once, with no look-ahead.
 */

/** Settled to stuck: how close to the bottom edge the bar's place is, in CSS pixels, with no speed. */
export const EDGE = 12;

/** The speeds, in px/ms, between which the slow change blends into the fast one. */
const FAST_FROM = 1;
const FAST_AT = 2.2;

/**
 * The slow change and the fast one. `ahead`: coming down, the look-ahead is the distance the page covers in this
 * many milliseconds at the current speed. `time` and `ease`: the animation.
 */
const SLOW = { ahead: 100, time: 340, ease: [0.4, 0.05, 0.2, 1] };
const FAST = { ahead: 210, time: 200, ease: [0.2, 0.55, 0.3, 1] };

/** The longest look-ahead, in CSS pixels, when slow; fast, this share of the screen's height. */
const MAX_LOOK_AHEAD = 260;
const MAX_LOOK_AHEAD_OF_SCREEN = 0.6;

/** Going back up to the labeled bar at speed, the change starts this many milliseconds before the lift. */
const LIFT_AHEAD_MS = 70;

/** How long the page rests at the top, in milliseconds, before pull to refresh is given back. */
export const TOP_REST = 300;

/** Stuck to settled: how far above the edge, in CSS pixels, the bar's place is before it counts as lifted. */
const LIFT = 4;

/** A change of direction travels this far, in CSS pixels, before it changes the state. */
const TURN = 12;

/**
 * With no movement for this long, in milliseconds, a bar that changed early and stopped short changes back, if
 * it stopped more than `EDGE + TURN` above the edge. Closer than that it stays, so a slow drag that pauses
 * there does not change it twice. A bar that changed before the lift and never lifted changes back too.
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

/** The widths that draw the compact layouts, as in the stylesheet. */
const PHONE_QUERY = '(width < 48rem)';

type BarState = 'stuck' | 'settled';

export interface BarPlace {
  state: BarState;
  /**
   * Where a change of direction is measured from: the gap closest to the edge since the bar stuck, or the
   * furthest from it since the bar settled.
   */
  turn: number;
}

/** How far into the fast change a speed is: 0 up to `FAST_FROM`, 1 from `FAST_AT`, with no step between. */
function fastness(speed: number): number {
  const k = Math.min(
    1,
    Math.max(0, (Math.abs(speed) - FAST_FROM) / (FAST_AT - FAST_FROM)),
  );
  return k * k * (3 - 2 * k);
}

const blend = (slow: number, fast: number, k: number): number =>
  slow + (fast - slow) * k;

/** The animation of a change made at `speed` px/ms, as the stylesheet's two custom properties. */
export function timing(speed: number): { time: string; ease: string } {
  const k = fastness(speed);
  const points = SLOW.ease.map((point, index) =>
    Number(blend(point, FAST.ease[index] ?? point, k).toFixed(3)),
  );
  return {
    time: `${Math.round(blend(SLOW.time, FAST.time, k))}ms`,
    ease: `cubic-bezier(${points.join(', ')})`,
  };
}

/**
 * The state for a `gap`, the distance from the bar's place in the page up to the bottom edge of the screen
 * (0 or less while the bar is stuck), moving toward the edge at `speed` px/ms (negative when moving away) on a
 * screen `screen` px tall.
 */
export function nextPlace(
  { state, turn }: BarPlace,
  gap: number,
  speed: number,
  screen: number,
): BarPlace {
  const k = fastness(speed);
  if (state === 'stuck') {
    const closest = Math.min(turn, gap);
    const early = Math.max(0, -speed) * LIFT_AHEAD_MS * k;
    return gap + early > LIFT && gap - closest >= TURN
      ? { state: 'settled', turn: gap }
      : { state, turn: closest };
  }
  const furthest = Math.max(turn, gap);
  const longest = Math.max(MAX_LOOK_AHEAD, screen * MAX_LOOK_AHEAD_OF_SCREEN);
  const ahead = Math.min(
    blend(MAX_LOOK_AHEAD, longest, k),
    Math.max(0, speed) * blend(SLOW.ahead, FAST.ahead, k),
  );
  // A bar that has been above the edge sticks as soon as it reaches it. One that changed before the lift is
  // still stuck, and only a turn back changes it again.
  const landed = gap <= 0 && furthest > 0;
  return landed || (gap <= EDGE + ahead && furthest - gap >= TURN)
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
  /** Whether the screen is narrow enough for the compact layouts, as the stylesheet reads it. */
  phone: () => boolean;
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
  phone: () => matches(PHONE_QUERY),
};

/**
 * What a state does not show is only faded by the stylesheet. Here it leaves reach and the buttons' names at
 * once: the quantity picker of the stuck bar, and the WhatsApp label of the other state. From md up both
 * labels' rules do not apply, and nothing is taken out.
 */
function reflect(bar: HTMLElement, phone: boolean): void {
  const stuck = phone && bar.dataset.barState === 'stuck';
  bar.querySelector('[data-quantity]')?.toggleAttribute('inert', stuck);
  const hidden: [string, boolean][] = [
    ['[data-bar-glyph]', stuck],
    ['[data-bar-short]', phone && !stuck],
  ];
  for (const [selector, hide] of hidden) {
    const label = bar.querySelector(selector);
    if (hide) label?.setAttribute('aria-hidden', 'true');
    else label?.removeAttribute('aria-hidden');
  }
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

  // The timing is written once per change, with the state, so a change under way keeps its own.
  const draw = (next: BarPlace, speed: number): void => {
    place = next;
    if (bar.dataset.barState === next.state) return;
    const { time, ease } = timing(speed);
    bar.style.setProperty('--buy-bar-time', time);
    bar.style.setProperty('--buy-bar-ease', ease);
    bar.dataset.barState = next.state;
    reflect(bar, env.phone());
  };

  const page = document.documentElement;
  let atTop: ReturnType<typeof setTimeout> | undefined;
  const holdOverscroll = (): void => {
    clearTimeout(atTop);
    if (env.scrollY() > 0) page.dataset.pageScrolled = '';
    else atTop = setTimeout(() => delete page.dataset.pageScrolled, TOP_REST);
  };

  holdOverscroll();
  draw(place, 0);
  reflect(bar, env.phone());
  // The first position is drawn without an animation: the styles are read before animating is turned on.
  void bar.offsetWidth;
  bar.dataset.barAnimate = '';

  const stop = env.watch(() => {
    holdOverscroll();
    // The window may have crossed the width where the layouts change.
    reflect(bar, env.phone());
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
    draw(nextPlace(place, gap, speed, window.innerHeight), speed);
    clearTimeout(stopped);
    // The page may stop before what the look-ahead expected: short of the edge, or before the lift.
    const short = place.state === 'stuck' && gap > EDGE + TURN;
    const unlifted = place.state === 'settled' && gap <= 0;
    if (short || unlifted) {
      const state = short ? 'settled' : 'stuck';
      stopped = setTimeout(() => draw({ state, turn: gap }, 0), STOPPED_AFTER);
    }
  });

  return () => {
    stop();
    clearTimeout(stopped);
    clearTimeout(atTop);
    delete page.dataset.pageScrolled;
    delete bar.dataset.barAnimate;
    bar.dataset.barState = 'stuck';
    reflect(bar, env.phone());
  };
}
