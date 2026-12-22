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

/** The part of an animation the module reads: the promise that settles when it has finished. */
interface Playback {
  finished: Promise<unknown>;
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
 * element is shown before the error propagates.
 */
export function initMotion(options: MotionOptions = {}): void {
  const root = options.root ?? document;
  const flagElement = options.flagElement ?? document.documentElement;
  const units: Unit[] = [];
  try {
    if (!flagElement.classList.contains(MOTION_FLAG_CLASS)) return;
    const reduced =
      options.reducedMotion ?? matches('(prefers-reduced-motion: reduce)');
    const printing = options.printing ?? matches('print');
    if (reduced || printing) return;
    observe(root, units, options);
  } catch (error) {
    for (const unit of units) clearStyle(unit.element);
    for (const photo of root.querySelectorAll<HTMLElement>(PHOTO_SELECTOR))
      clearStyle(photo);
    throw error;
  } finally {
    flagElement.classList.remove(MOTION_FLAG_CLASS);
  }
}

function observe(
  root: ParentNode,
  units: Unit[],
  options: MotionOptions,
): void {
  const intensity = intensityOf(root);
  units.push(...collect(root, intensity));
  if (units.length === 0) return;

  const run = options.animate ?? animate;
  const watch = options.inView ?? (inView as InViewFn);
  const viewportHeight = options.viewportHeight ?? (() => window.innerHeight);
  const scrollSpeed = options.scrollSpeed ?? trackScrollSpeed();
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
    const done = (): void => clearStyle(element);
    try {
      const { opacity, ...rest } = plan.frames;
      const runs =
        plan.fade && opacity
          ? [
              run(element, { opacity }, plan.fade),
              run(element, rest, plan.timing),
            ]
          : [run(element, plan.frames, plan.timing)];
      Promise.all(runs.map((playback) => playback.finished)).then(done, done);
    } catch {
      done();
    }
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

  // inView calls back once per element as the browser reports it, all in one task. The microtask
  // runs after the last of them, so the cards of one moment stagger together, in document order.
  const arrive = (element: Element, entry: IntersectionObserverEntry): void => {
    const unit = unitOf.get(element);
    if (!unit) return;
    if (batch.length === 0) queueMicrotask(flush);
    batch.push({ unit, entry });
    batch.sort((a, b) => units.indexOf(a.unit) - units.indexOf(b.unit));
  };
  const elementsOf = (cards: boolean): HTMLElement[] =>
    units
      .filter((unit) => Boolean(unit.group) === cards)
      .map((unit) => unit.element);
  const cards = elementsOf(true);
  const others = elementsOf(false);
  if (others.length > 0) watch(others, arrive, { margin: TRIGGER_MARGIN });
  if (cards.length > 0) watch(cards, arrive, { margin: CARD_MARGIN });

  // Focus lands only in what the visitor can see: a hidden field that took focus would be an
  // invisible caret. The element and everything hidden before it are shown at once.
  root.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    let last = -1;
    for (const [index, unit] of units.entries())
      if (unit.waiting && unit.element.contains(target)) last = index;
    for (const unit of units.slice(0, last + 1)) if (unit.waiting) show(unit);
  });
}

/** Follows the window's scroll with one passive listener and answers with the speed over the last 100 ms. */
function trackScrollSpeed(): () => number {
  const tracker = createScrollSpeed();
  window.addEventListener(
    'scroll',
    () => tracker.sample(window.scrollY, performance.now()),
    { passive: true },
  );
  return () => tracker.speed(performance.now());
}
