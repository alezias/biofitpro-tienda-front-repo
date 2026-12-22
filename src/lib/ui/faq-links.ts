/**
 * Opens the home page question that an address names: /#faq-envios opens the question with that id
 * and scrolls to it. Some browsers open a closed <details> by themselves when the fragment is inside
 * it, others do not, so the page does it here: on the first load, whenever the fragment changes, and
 * when a link to the question is clicked again (the address does not change then, so no hashchange).
 *
 * The question's group moves in as it comes into view (src/lib/motion): the scroll starts that move,
 * and the group still carries its start offset while it runs, so a scroll made during the move lands
 * off the mark by that offset. After the scroll the page waits until it has stopped and the movement
 * has ended, then puts the question where its scroll margin says.
 */

/** Frames to wait for the page to be still: no scroll, and no animation of the question's group. */
const STILL_FRAMES = 5;

/** The most frames to wait for the page to be still, about three seconds (the motion's safety net). */
const MAX_FRAMES = 180;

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

/**
 * Resolves once the page has been still for STILL_FRAMES frames: the scroll position has not moved
 * and no animation of the question's group is running. Gives up after MAX_FRAMES frames.
 */
async function settled(doc: Document, element: Element): Promise<void> {
  const view = doc.defaultView ?? window;
  let lastY = view.scrollY;
  let still = 0;
  for (let frame = 0; frame < MAX_FRAMES && still < STILL_FRAMES; frame++) {
    await nextFrame();
    const moving = movingAnimations(doc, element).length > 0;
    still = view.scrollY === lastY && !moving ? still + 1 : 0;
    lastY = view.scrollY;
  }
}

/**
 * Scrolls the question to where its scroll margin puts it, if it is not there. Instant, so it does
 * not start a second smooth scroll.
 */
function alignToMargin(element: Element): void {
  const margin =
    Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  if (Math.abs(element.getBoundingClientRect().top - margin) > 1)
    element.scrollIntoView({ behavior: 'instant' });
}

/**
 * Opens the question that `hash` names and scrolls to it. The scroll is made now, which starts the
 * question's move, and made right once the page has settled. Returns the question, or undefined when
 * the hash names no question (no id, an unknown id, or an element that is not a <details>).
 */
export function openQuestionAt(
  doc: Document,
  hash: string,
): HTMLDetailsElement | undefined {
  const id = fragmentId(hash);
  if (id === '') return undefined;
  const target = doc.getElementById(id);
  if (!(target instanceof HTMLDetailsElement)) return undefined;
  target.open = true;
  target.scrollIntoView();
  void settled(doc, target).then(() => alignToMargin(target));
  return target;
}

/**
 * Opens the question of the current address now, and again whenever the fragment changes or a link
 * to a question on this page is clicked.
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
    const link =
      event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    const url = new URL(link.getAttribute('href') ?? '', win.location.href);
    if (url.pathname !== win.location.pathname || url.hash === '') return;
    openQuestionAt(doc, url.hash);
  });
}
