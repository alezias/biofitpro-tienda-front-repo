/**
 * Opens the home page question that an address names: /#faq-envios opens the question with that id
 * and scrolls to it. Some browsers open a closed <details> by themselves when the fragment is inside
 * it, others do not, so the page does it here: on the first load, whenever the fragment changes, and
 * when a link to the question is clicked again (the address does not change then, so no hashchange).
 *
 * The question's group moves in as it comes into view (src/lib/motion): the scroll starts that move,
 * and the group still carries its start offset while it runs, so a scroll made during the move lands
 * off the mark by that offset. After the scroll the page waits until it has stopped and the movement
 * has ended, then puts the question where its scroll margin says. That correction is only for a page
 * the visitor leaves alone: any scroll the visitor starts (the wheel, the keys, a touch, a press) ends
 * it, and so does a page that stays still with the question far from its margin, which is what a
 * scrollbar drag leaves behind. At most one correction is pending.
 */

/** Frames to wait for the page to be still: no scroll, and no animation of the question's group. */
const STILL_FRAMES = 5;

/** The most frames to wait for the page to settle, about three seconds (the motion's safety net). */
const MAX_FRAMES = 180;

/** Frames without a scroll after which a question far from its margin counts as left by the visitor. */
const DRIFT_FRAMES = 6;

/**
 * How far a question may sit from its margin while the page is still. A move offsets its group by at
 * most 40 px, so a question further away than this was moved by the visitor.
 */
const DRIFT_LIMIT = 64;

/** The events a visitor scrolls with. A correction gives way to any of them, on the window, before the page sees them. */
const VISITOR_EVENTS = [
  'wheel',
  'touchstart',
  'pointerdown',
  'keydown',
] as const;

/** The correction that waits for the page to settle, so the next one can end it. */
interface Correction {
  abort: () => void;
}

let pending: Correction | undefined;

/** The id a fragment names, decoded; empty for no fragment or one that is not valid percent-encoding. */
function fragmentId(hash: string): string {
  try {
    return decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return '';
  }
}

/** Resolves on the next animation frame. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/**
 * The finite animations that move the element, or a group it sits in or holds. An endless animation
 * is left out: it never ends, so waiting for it would wait forever.
 */
function movingAnimations(doc: Document, element: Element): Animation[] {
  if (typeof doc.getAnimations !== 'function') return [];
  return doc.getAnimations().filter((animation) => {
    const effect = animation.effect;
    if (!effect || !('target' in effect)) return false;
    const target = effect.target;
    if (!(target instanceof Element)) return false;
    if (effect.getTiming().iterations === Infinity) return false;
    return target.contains(element) || element.contains(target);
  });
}

/** How far the question's summary is from its scroll margin, in pixels, as the viewport shows it now. */
function marginOffset(element: Element): number {
  const margin =
    Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  return Math.abs(element.getBoundingClientRect().top - margin);
}

/**
 * Waits for the page to settle: no scroll and no animation of the question's group for STILL_FRAMES
 * frames. Resolves true when it has settled, and false when the visitor stopped the correction, the
 * page stayed still with the question far from its margin, or MAX_FRAMES ran out first.
 */
async function settle(
  doc: Document,
  view: Window,
  element: Element,
  stopped: () => boolean,
): Promise<boolean> {
  let lastY = view.scrollY;
  let scrolled = false;
  let calm = 0;
  let quiet = 0;
  for (let frame = 0; frame < MAX_FRAMES; frame++) {
    await nextFrame();
    if (stopped()) return false;
    const y = view.scrollY;
    const moved = y !== lastY;
    lastY = y;
    if (moved) scrolled = true;
    calm = moved ? 0 : calm + 1;
    // A question still far from its margin is on its way (a scroll that has not started yet, or one
    // the page cannot finish): it does not count as settled.
    const near = marginOffset(element) <= DRIFT_LIMIT;
    quiet =
      moved || !near || movingAnimations(doc, element).length > 0
        ? 0
        : quiet + 1;
    if (scrolled && calm >= DRIFT_FRAMES && !near) return false;
    if (quiet >= STILL_FRAMES) return true;
  }
  return false;
}

/**
 * Puts the question where its scroll margin says, once the page has settled, unless the visitor
 * takes the page first. Replaces the pending correction, if there is one.
 */
function correctWhenSettled(doc: Document, target: HTMLDetailsElement): void {
  const view = doc.defaultView ?? window;
  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    for (const type of VISITOR_EVENTS)
      view.removeEventListener(type, stop, true);
    if (pending === correction) pending = undefined;
  };
  const correction: Correction = { abort: stop };
  pending = correction;
  for (const type of VISITOR_EVENTS)
    view.addEventListener(type, stop, { capture: true, passive: true });
  void settle(doc, view, target, () => stopped).then((settled) => {
    if (settled && !stopped && marginOffset(target) > 1)
      target.scrollIntoView({ behavior: 'instant' });
    stop();
  });
}

/**
 * Opens the question that `hash` names and scrolls to it. The scroll is made now, which starts the
 * question's move, and the question is put right once the page has settled, if the visitor has not
 * scrolled meanwhile. Returns the question, or undefined when the hash names no question (no id, an
 * unknown id, or an element that is not a <details>). Any correction still pending is dropped first.
 */
export function openQuestionAt(
  doc: Document,
  hash: string,
): HTMLDetailsElement | undefined {
  pending?.abort();
  const id = fragmentId(hash);
  if (id === '') return undefined;
  const target = doc.getElementById(id);
  if (!(target instanceof HTMLDetailsElement)) return undefined;
  target.open = true;
  target.scrollIntoView();
  correctWhenSettled(doc, target);
  return target;
}

/**
 * Opens the question of the current address now, and again whenever the fragment changes or a link
 * to a question on this page is clicked. A modified click (a new tab) or one with another button
 * leaves this page where it is.
 */
export function initFaqLinks(
  doc: Document = document,
  win: Pick<Window, 'location' | 'addEventListener'> = window,
): void {
  const open = (): void => {
    openQuestionAt(doc, win.location.hash);
  };
  open();
  win.addEventListener('hashchange', open);
  doc.addEventListener('click', (event) => {
    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link =
      event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    const url = new URL(link.getAttribute('href') ?? '', win.location.href);
    if (url.pathname !== win.location.pathname || url.hash === '') return;
    openQuestionAt(doc, url.hash);
  });
}
