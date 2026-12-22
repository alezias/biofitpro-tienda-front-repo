/**
 * Scroll reveals built on Motion: `animate` from motion/mini (the WAAPI build, no springs), and a
 * small IntersectionObserver wrapper with the contract of Motion's `inView`. Mark an element with data-motion-move="rise" (a heading that unmasks), "follow" (the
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
 */
import { animate } from 'motion/mini';
import { createScrollSpeed } from './speed';
import {
  type Frames,
  type Intensity,
  type Move,
  type Plan,
  CARD_MARGIN,
  CATCH_UP_LINE,
  FAST_SCROLL_SPEED,
  MOTION_FLAG_CLASS,
  PHONE_MAX_ANIMATING,
  PHONE_QUERY,
  PRESHOW_MARGIN,
  SHOW_AT_ONCE_EVENT,
  TRIGGER_MARGIN,
  isIntensity,
  planMove,
  planPhoto,
  runsMove,
} from './presets';

const TARGET_SELECTOR = '[data-motion-move]';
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
  onStart: (
    element: Element,
    entry: IntersectionObserverEntry,
  ) => void | (() => void),
  options: {
    margin: typeof TRIGGER_MARGIN | typeof CARD_MARGIN | typeof PRESHOW_MARGIN;
    /** Called for an element that is entirely above the screen and was never in view: the visitor jumped past it. */
    skipped?: (element: Element) => void;
  },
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
  /** The reduced-motion preference as a media query list, to hear it change. Read from matchMedia when omitted. */
  reducedMotionQuery?: PreferenceQuery;
  /** Whether the screen is a phone (below md). Read from matchMedia when omitted. */
  phone?: boolean;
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
    if (element instanceof HTMLElement)
      units.push({ element, move, group, waiting: true });
  };
  for (const element of root.querySelectorAll(TARGET_SELECTOR)) {
    const move = element.getAttribute('data-motion-move') ?? '';
    if (!runsMove(intensity, move)) continue;
    if (move === 'cascade')
      for (const child of element.children) add(child, move, element);
    else add(element, move);
  }
  return units.sort(byPage);
}

/**
 * Orders two units as they stand on the page now. A listing moves its cards in the DOM when it sorts or shows
 * more, so the order is read at each reveal, not once at load.
 */
function byPage(a: Unit, b: Unit): number {
  return a.element.compareDocumentPosition(b.element) &
    Node.DOCUMENT_POSITION_FOLLOWING
    ? -1
    : 1;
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

/**
 * Calls `onStart` once an element is in view (its top inside the margin). Like Motion's `inView`,
 * a function it returns is kept and called when the element leaves, and the element is watched
 * again; any other return value ends the watching of that element. An element reported above the
 * screen without ever being in view (a restored scroll position, a jump) goes to `skipped`: the
 * browser never reports it as in view. Written here, not imported, because the module is held to a
 * size budget and the import costs more than this does.
 */
const inView: InViewFn = (elements, onStart, { margin, skipped }) => {
  const ends = new Map<Element, () => void>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const { target } = entry;
        if (!entry.isIntersecting) {
          if (entry.boundingClientRect.top < 0) skipped?.(target);
          ends.get(target)?.();
          ends.delete(target);
        } else if (!ends.has(target)) {
          const leave = onStart(target, entry);
          if (leave) ends.set(target, leave);
          else observer.unobserve(target);
        }
      }
    },
    { rootMargin: margin },
  );
  for (const element of elements) observer.observe(element);
  return () => observer.disconnect();
};

function observe(
  root: ParentNode,
  units: Unit[],
  options: MotionOptions,
): () => void {
  const intensity = intensityOf(root);
  units.push(...collect(root, intensity));
  if (units.length === 0) return noop;

  const run = options.animate ?? animate;
  const watch = options.inView ?? inView;
  const phone = options.phone ?? matches(PHONE_QUERY);
  const tracker = options.scrollSpeed ? undefined : createScrollSpeed();
  const scrollSpeed =
    options.scrollSpeed ?? (() => tracker?.speed(performance.now()) ?? 0);
  let running = 0;
  const active = new Set<Playback>();
  let stopped = false;
  const unitOf = new Map<Element, Unit>();
  const photoOf = new Map<Unit, HTMLElement>();

  for (const unit of units) {
    unitOf.set(unit.element, unit);
    setStart(unit.element, planMove(unit.move, intensity, { phone }).frames);
    const photo = unit.group
      ? unit.element.querySelector<HTMLElement>(PHOTO_SELECTOR)
      : null;
    const start = planPhoto(intensity);
    if (photo && start) {
      photo.style.setProperty('transform', start.frames.transform[0]);
      photoOf.set(unit, photo);
    }
  }

  const play = (
    element: HTMLElement,
    plan: Plan,
    settled?: () => void,
  ): void => {
    const started: Playback[] = [];
    const done = (): void => {
      for (const playback of started) active.delete(playback);
      clearStyle(element);
      settled?.();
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

  /**
   * Shows every unit before `unit` on the page that has not been shown, with no movement. A unit that is not
   * displayed (a card a listing has not shown yet) has not been passed, so it stays as it is.
   */
  const onPage = (unit: Unit): boolean =>
    unit.waiting && getComputedStyle(unit.element).display !== 'none';
  const showBefore = (unit: Unit): void => {
    for (const other of units.sort(byPage)) {
      if (other === unit) return;
      if (onPage(other)) show(other);
    }
  };

  let batch: Arrival[] = [];
  const flush = (): void => {
    if (stopped) return;
    // In page order, so a batch staggers in reading order whatever order the markup had.
    const arrivals = batch
      .filter(({ unit }) => unit.waiting)
      .sort((a, b) => byPage(a.unit, b.unit));
    batch = [];
    // The cards that trigger in the same frame are one batch, whichever group they belong to.
    const cards = arrivals.filter(({ unit }) => unit.group).length;
    const fast = arrivals.length > 0 && scrollSpeed() > FAST_SCROLL_SPEED;
    let place = 0;
    for (const { unit, entry } of arrivals) {
      showBefore(unit);
      // On a phone only a few elements move at once; the rest of the batch is simply there.
      if (phone && running >= PHONE_MAX_ANIMATING) {
        show(unit);
        continue;
      }
      unit.waiting = false;
      const catchUp =
        fast ||
        entry.boundingClientRect.top < window.innerHeight * CATCH_UP_LINE;
      const index = { catchUp, index: place, count: cards, phone };
      if (unit.group) place += 1;
      if (catchUp) clearStyle(unit.element);
      running += 1;
      play(unit.element, planMove(unit.move, intensity, index), () => {
        running -= 1;
      });
      const photo = photoOf.get(unit);
      const photoPlan = planPhoto(intensity, index);
      if (photo && photoPlan) play(photo, photoPlan);
      else if (photo) clearStyle(photo);
    }
  };

  // The observers (cards, the rest, the pre-show) call back one after the other, with a microtask
  // checkpoint between. The flush waits for a later task (a timer of zero), so a card and a badge inside it that first show
  // together are one batch, in document order, and the badge cannot show its card at once.
  const arrive = (element: Element, entry: IntersectionObserverEntry): void => {
    const unit = unitOf.get(element);
    if (!unit) return;
    if (batch.length === 0) setTimeout(flush, 0);
    batch.push({ unit, entry });
  };
  const elementsOf = (cards: boolean): HTMLElement[] =>
    units
      .filter((unit) => Boolean(unit.group) === cards)
      .map((unit) => unit.element);
  const cards = elementsOf(true);
  const others = elementsOf(false);
  // Hidden elements within half a screen below the bottom edge. At normal speed they only wait. If
  // the page is scrolling fast when one comes within reach, or the scroll speeds up while it is
  // there, it is shown at once, so the flick never runs into a blank element.
  const nearby = new Set<Unit>();
  const showAtOnce = (unit: Unit): void => {
    if (!unit.waiting) return;
    showBefore(unit);
    show(unit);
  };
  const preShow = (element: Element): (() => void) => {
    const unit = unitOf.get(element);
    if (!unit) return noop;
    if (scrollSpeed() > FAST_SCROLL_SPEED) showAtOnce(unit);
    else nearby.add(unit);
    return () => void nearby.delete(unit);
  };
  // A jump (an anchor, the footer, a restored position) can carry the visitor past targets without
  // any observer reporting them: they go from below the screen to above it, never in view. When the
  // position moves by more than a screen in one step, one pass over what still waits shows the
  // targets that are entirely above the screen.
  let lastY = window.scrollY;
  const onScroll = (): void => {
    const y = window.scrollY;
    tracker?.sample(y, performance.now());
    if (Math.abs(y - lastY) > window.innerHeight)
      for (const unit of units)
        if (unit.waiting && unit.element.getBoundingClientRect().bottom < 0)
          showAtOnce(unit);
    lastY = y;
    if (nearby.size > 0 && scrollSpeed() > FAST_SCROLL_SPEED) {
      for (const unit of nearby) showAtOnce(unit);
      nearby.clear();
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  // A target the visitor jumped past is reported above the screen and never in view: it is shown at
  // once, with everything hidden before it, as if it had been scrolled through.
  const skipped = (element: Element): void => {
    const unit = unitOf.get(element);
    if (unit) showAtOnce(unit);
  };
  const disconnects: VoidFunction[] = [];
  if (others.length > 0)
    disconnects.push(
      watch(others, arrive, { margin: TRIGGER_MARGIN, skipped }),
    );
  if (cards.length > 0)
    disconnects.push(watch(cards, arrive, { margin: CARD_MARGIN, skipped }));
  disconnects.push(
    watch(
      units.map((unit) => unit.element),
      preShow,
      { margin: PRESHOW_MARGIN, skipped },
    ),
  );

  // Focus lands only in what the visitor can see: a hidden field that took focus would be an
  // invisible caret. The element and every waiting unit on the page before it are shown at once.
  const onFocus = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    let last = -1;
    for (const [index, unit] of units.sort(byPage).entries())
      if (unit.waiting && unit.element.contains(target)) last = index;
    for (const unit of units.slice(0, last + 1)) if (onPage(unit)) show(unit);
  };
  root.addEventListener('focusin', onFocus);
  // A page that re-orders the cards it shows asks for them at once: they were already on the page, so they do not arrive again.
  const onShowAtOnce = (event: Event): void => {
    for (const element of (event as CustomEvent<Element[]>).detail) {
      const unit = unitOf.get(element);
      if (unit?.waiting) show(unit);
    }
  };
  root.addEventListener(SHOW_AT_ONCE_EVENT, onShowAtOnce);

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
    root.removeEventListener(SHOW_AT_ONCE_EVENT, onShowAtOnce);
    query?.removeEventListener('change', onPreference);
    window.removeEventListener('scroll', onScroll);
    nearby.clear();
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
