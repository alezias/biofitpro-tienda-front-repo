/**
 * Scroll reveals built on Motion: `animate` from motion/mini (the WAAPI build, no springs) and
 * `inView`. Mark an element with data-motion-move="rise" (a heading that unmasks), "follow" (the
 * line under it), "pop" (a badge) or "cascade" (a group whose direct children arrive one by one),
 * and the image inside a cascading card with data-motion-photo. The page's intensity is read from
 * main[data-motion]. The move values are in presets.ts, and docs/motion.md lists them.
 *
 * Each element reveals once. A heading, a line or a badge starts when its top is 8% inside the
 * screen. A cascading card is observed on its own and starts as it enters, and the cards that
 * trigger in the same frame stagger in reading order within 100 ms in all. One first seen high on
 * the screen, or in a batch that triggers while the page scrolls faster than 1000 px/s, plays the
 * short catch-up instead. When an element reveals, or takes focus, every earlier one still waiting
 * is shown at once, so nothing the visitor jumped past stays blank or replays, and a hidden field
 * never holds focus. Finished elements lose the inline style the move set, so a clip never crops
 * an italic overhang afterwards.
 *
 * The markup ships visible. The inline head script (prehide.ts) sets MOTION_FLAG_CLASS on <html>, and the
 * stylesheet hides the marked elements while it is on. This module takes over: it writes each
 * element's start state inline and removes the flag in the same task, so the hand-over never paints.
 * A module that finds the flag already gone (the 3 s safety net, reduced motion, no
 * IntersectionObserver) does nothing, so content never stays hidden. Print and reduced motion show everything and observe nothing.
 * A visitor who turns reduced motion on while the page is open gets the same: everything still
 * waiting is shown at once, running animations are cancelled and the observers are disconnected.
 *
 * The legacy data-reveal attribute still works: it maps to the `plain` move until a page asks for
 * its own moves.
 */
import { inView } from 'motion';
import { animate } from 'motion/mini';
import { MOTION_FLAG_CLASS } from './prehide';
import { createScrollSpeed } from './speed';
import {
  type Frames,
  type Intensity,
  type Move,
  type Plan,
  CARD_MARGIN,
  CATCH_UP_LINE,
  FAST_SCROLL_SPEED,
  TRIGGER_MARGIN,
  isIntensity,
  isMove,
  planMove,
  planPhoto,
  runsMove,
} from './presets';

const TARGET_SELECTOR = '[data-motion-move], [data-reveal]';
const PHOTO_SELECTOR = '[data-motion-photo]';
const STYLE_PROPERTIES = ['opacity', 'transform', 'clip-path'] as const;

/** The part of an animation the module uses: the promise that settles when it has finished, and a way to stop it. */
interface Playback {
  finished: Promise<unknown>;
  cancel?: () => void;
}

export type AnimateFn = (
  element: HTMLElement,
  keyframes: Partial<Frames>,
  options: {
    duration: number;
    delay: number;
    ease: [number, number, number, number];
  },
) => Playback;

export type InViewFn = (
  elements: Element[],
  onStart: (element: Element, entry: IntersectionObserverEntry) => void,
  options: { margin: typeof TRIGGER_MARGIN | typeof CARD_MARGIN },
) => VoidFunction;

/** The part of a MediaQueryList the module uses to hear the reduced-motion preference change. */
interface PreferenceQuery {
  matches: boolean;
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

export interface MotionOptions {
  /** The document or element whose marked descendants are revealed. */
  root?: ParentNode;
  /** The element that carries MOTION_FLAG_CLASS. The document element when omitted. */
  flagElement?: Element;
  /** Whether the visitor asked for reduced motion. Read from matchMedia when omitted. */
  reducedMotion?: boolean;
  /** Whether the page is being printed. Read from matchMedia when omitted. */
  printing?: boolean;
  /** The height of the screen, for the catch-up line. The window's inner height when omitted. */
  viewportHeight?: () => number;
  /** The reduced-motion preference as a media query list, to hear it change. Read from matchMedia when omitted. */
  reducedMotionQuery?: PreferenceQuery;
  /**
   * Runs a function after every observer callback of the moment has been delivered. A task, not a
   * microtask: the observers call back one after the other, with a microtask checkpoint between.
   */
  afterCallbacks?: (run: () => void) => void;
  /** The scroll speed in px/s over the last 100 ms. Measured from the window's scroll events when omitted. */
  scrollSpeed?: () => number;
  animate?: AnimateFn;
  inView?: InViewFn;
}

interface Unit {
  element: HTMLElement;
  move: Move;
  /** The cascade group the element belongs to, if any. */
  group: Element | undefined;
  /** False until the element has been shown, with or without a move. */
  waiting: boolean;
}

interface Arrival {
  unit: Unit;
  entry: IntersectionObserverEntry;
}

function matches(query: string): boolean {
  return (
    typeof window.matchMedia === 'function' && window.matchMedia(query).matches
  );
}

/** Removes what a move wrote inline, so the stylesheet's own values apply again. */
function clearStyle(element: HTMLElement): void {
  for (const property of STYLE_PROPERTIES)
    element.style.removeProperty(property);
}

function intensityOf(root: ParentNode): Intensity {
  const value =
    root.querySelector<HTMLElement>('main[data-motion]')?.dataset.motion;
  return isIntensity(value) ? value : 'calm';
}

/** Every element that will move, in document order, with cascade groups expanded into their children. */
function collect(root: ParentNode, intensity: Intensity): Unit[] {
  const units: Unit[] = [];
  const add = (element: Element, move: Move, group?: Element): void => {
    if (element instanceof HTMLElement && runsMove(intensity, move))
      units.push({ element, move, group, waiting: true });
  };
  for (const element of root.querySelectorAll(TARGET_SELECTOR)) {
    const move = element.getAttribute('data-motion-move');
    if (move === null) add(element, 'plain');
    else if (!isMove(move)) continue;
    else if (move === 'cascade')
      for (const child of element.children) add(child, 'cascade', element);
    else add(element, move);
  }
  return units.sort((a, b) =>
    a.element.compareDocumentPosition(b.element) &
    Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1,
  );
}

/** The element's start state, written inline. The stylesheet hid it only until now. */
function setStart(element: HTMLElement, frames: Frames): void {
  if (frames.opacity)
    element.style.setProperty('opacity', String(frames.opacity[0]));
  element.style.setProperty('transform', frames.transform[0]);
  if (frames.clipPath)
    element.style.setProperty('clip-path', frames.clipPath[0]);
}

/**
 * Reveals the marked elements under `root`, once each, as they come into view. Takes over from the
 * head script's flag: the flag is removed when this returns, and if setup throws, every marked
 * element is shown before the error propagates. Returns a function that stops everything: it shows
 * what is still waiting, cancels running animations, disconnects the observers and removes the
 * listeners.
 */
export function initMotion(options: MotionOptions = {}): () => void {
  const root = options.root ?? document;
  const flagElement = options.flagElement ?? document.documentElement;
  const units: Unit[] = [];
  try {
    if (!flagElement.classList.contains(MOTION_FLAG_CLASS)) return noop;
    const reduced =
      options.reducedMotion ?? matches('(prefers-reduced-motion: reduce)');
    const printing = options.printing ?? matches('print');
    if (reduced || printing) return noop;
    return observe(root, units, options);
  } catch (error) {
    for (const unit of units) clearStyle(unit.element);
    for (const photo of root.querySelectorAll<HTMLElement>(PHOTO_SELECTOR))
      clearStyle(photo);
    throw error;
  } finally {
    flagElement.classList.remove(MOTION_FLAG_CLASS);
  }
}

function noop(): void {}

function observe(
  root: ParentNode,
  units: Unit[],
  options: MotionOptions,
): () => void {
  const intensity = intensityOf(root);
  units.push(...collect(root, intensity));
  if (units.length === 0) return noop;

  const run = options.animate ?? animate;
  const watch = options.inView ?? (inView as InViewFn);
  const viewportHeight = options.viewportHeight ?? (() => window.innerHeight);
  const afterCallbacks =
    options.afterCallbacks ?? ((fn: () => void) => void setTimeout(fn, 0));
  const tracking = options.scrollSpeed ? undefined : trackScrollSpeed();
  const scrollSpeed = options.scrollSpeed ?? (() => tracking?.speed() ?? 0);
  const active = new Set<Playback>();
  let stopped = false;
  const unitOf = new Map<Element, Unit>();
  const photoOf = new Map<Unit, HTMLElement>();

  for (const unit of units) {
    unitOf.set(unit.element, unit);
    setStart(unit.element, planMove(unit.move, intensity).frames);
    const photo = unit.group
      ? unit.element.querySelector<HTMLElement>(PHOTO_SELECTOR)
      : null;
    const start = planPhoto(intensity);
    if (photo && start) {
      photo.style.setProperty('transform', start.frames.transform[0]);
      photoOf.set(unit, photo);
    }
  }

  const play = (element: HTMLElement, plan: Plan): void => {
    const started: Playback[] = [];
    const done = (): void => {
      for (const playback of started) active.delete(playback);
      clearStyle(element);
    };
    try {
      const { opacity, ...rest } = plan.frames;
      if (plan.fade && opacity) {
        started.push(run(element, { opacity }, plan.fade));
        started.push(run(element, rest, plan.timing));
      } else started.push(run(element, plan.frames, plan.timing));
    } catch {
      for (const playback of started) playback.cancel?.();
      started.length = 0;
      done();
      return;
    }
    for (const playback of started) active.add(playback);
    Promise.all(started.map((playback) => playback.finished)).then(done, done);
  };

  const show = (unit: Unit): void => {
    unit.waiting = false;
    clearStyle(unit.element);
    const photo = photoOf.get(unit);
    if (photo) clearStyle(photo);
  };

  /** Shows every unit before `unit` that has not been shown, with no movement. */
  const showBefore = (unit: Unit): void => {
    for (const other of units) {
      if (other === unit) return;
      if (other.waiting) show(other);
    }
  };

  let batch: Arrival[] = [];
  const flush = (): void => {
    if (stopped) return;
    const arrivals = batch.filter(({ unit }) => unit.waiting);
    batch = [];
    // The cards that trigger in the same frame are one batch, whichever group they belong to.
    const cards = arrivals.filter(({ unit }) => unit.group).length;
    const fast = arrivals.length > 0 && scrollSpeed() > FAST_SCROLL_SPEED;
    let place = 0;
    for (const { unit, entry } of arrivals) {
      showBefore(unit);
      unit.waiting = false;
      const catchUp =
        fast || entry.boundingClientRect.top < viewportHeight() * CATCH_UP_LINE;
      const index = { catchUp, index: place, count: cards };
      if (unit.group) place += 1;
      if (catchUp) clearStyle(unit.element);
      play(unit.element, planMove(unit.move, intensity, index));
      const photo = photoOf.get(unit);
      const photoPlan = planPhoto(intensity, index);
      if (photo && photoPlan) play(photo, photoPlan);
      else if (photo) clearStyle(photo);
    }
  };

  // The two observers (cards and the rest) call back one after the other, with a microtask checkpoint
  // between. The flush waits for a later task, so a card and a badge inside it that first show
  // together are one batch, in document order, and the badge cannot show its card at once.
  const arrive = (element: Element, entry: IntersectionObserverEntry): void => {
    const unit = unitOf.get(element);
    if (!unit) return;
    if (batch.length === 0) afterCallbacks(flush);
    batch.push({ unit, entry });
    batch.sort((a, b) => units.indexOf(a.unit) - units.indexOf(b.unit));
  };
  const elementsOf = (cards: boolean): HTMLElement[] =>
    units
      .filter((unit) => Boolean(unit.group) === cards)
      .map((unit) => unit.element);
  const cards = elementsOf(true);
  const others = elementsOf(false);
  const disconnects: VoidFunction[] = [];
  if (others.length > 0)
    disconnects.push(watch(others, arrive, { margin: TRIGGER_MARGIN }));
  if (cards.length > 0)
    disconnects.push(watch(cards, arrive, { margin: CARD_MARGIN }));

  // Focus lands only in what the visitor can see: a hidden field that took focus would be an
  // invisible caret. The element and everything hidden before it are shown at once.
  const onFocus = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    let last = -1;
    for (const [index, unit] of units.entries())
      if (unit.waiting && unit.element.contains(target)) last = index;
    for (const unit of units.slice(0, last + 1)) if (unit.waiting) show(unit);
  };
  root.addEventListener('focusin', onFocus);

  const query =
    options.reducedMotionQuery ??
    (typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : undefined);

  /** Shows what is still waiting, cancels what is running and lets go of every listener. */
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    for (const disconnect of disconnects) disconnect();
    root.removeEventListener('focusin', onFocus);
    query?.removeEventListener('change', onPreference);
    tracking?.dispose();
    for (const playback of active) playback.cancel?.();
    active.clear();
    batch = [];
    for (const unit of units) {
      unit.waiting = false;
      show(unit);
    }
  };
  // A visitor can turn reduced motion on while the page is open: everything is shown and still.
  function onPreference(): void {
    if (query?.matches) stop();
  }
  query?.addEventListener('change', onPreference);
  return stop;
}

/** Follows the window's scroll with one passive listener and answers with the speed over the last 100 ms. */
function trackScrollSpeed(): { speed(): number; dispose(): void } {
  const tracker = createScrollSpeed();
  const onScroll = (): void =>
    tracker.sample(window.scrollY, performance.now());
  window.addEventListener('scroll', onScroll, { passive: true });
  return {
    speed: () => tracker.speed(performance.now()),
    dispose: () => window.removeEventListener('scroll', onScroll),
  };
}
