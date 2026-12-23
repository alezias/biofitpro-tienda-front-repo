/**
 * The scroll reveal. The stylesheet ("Things arrive" in motion.css) grows every marked block on the first
 * paint. This holds the blocks that are still below the screen, a little smaller and fainter, and grows each
 * one as it comes in. What is on the first screen is left to the stylesheet, so nothing is drawn twice.
 * Without scripts, or with reduced motion, nothing is held back.
 */
import { LISTING_RESTORED_ATTRIBUTE } from './listing';

/** A listing the visitor came back to is shown as it was left: its blocks are not held back. */
const RESTORED_SELECTOR = `[${LISTING_RESTORED_ATTRIBUTE}]`;

/** The blocks that grow: a section's heading, and its grid as one piece. */
const GROW_SELECTOR = '[data-grow]';

/** An element grows once its top is this share of the screen above the bottom edge, where it can be seen. */
export const LINE = 15;
/** On a slow scroll it grows this long after it entered, so nothing rests faded at the edge. */
export const LINGER_MS = 350;
/** The wait between two blocks that come in together, such as a heading and its grid. */
const STAGGER_MS = 100;

/** Everything above the line counts as in view, so an element a jump has passed is reported too. */
const ABOVE = '99999px 0px';

/** Where the element's place in the page starts. The box it is drawn in is smaller until it has grown. */
function pageTop(el: HTMLElement): number {
  const parent = el.offsetParent;
  return el.offsetTop + (parent instanceof HTMLElement ? pageTop(parent) : 0);
}

/** Prepares the elements below the screen and grows each one once, as it comes in. */
export function initGrow(root: ParentNode = document): void {
  if (
    typeof IntersectionObserver === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;

  const below = [...root.querySelectorAll<HTMLElement>(GROW_SELECTOR)].filter(
    (el) =>
      pageTop(el) - window.scrollY >= window.innerHeight &&
      !el.closest(RESTORED_SELECTOR),
  );
  // The page is on its way to what the address names, such as a question of the FAQ: it has to stay where it is.
  const named = document.getElementById(window.location.hash.slice(1));
  const waiting = below.filter((el) => !(named && el.contains(named)));

  const timers = new Map<Element, number>();

  const grow = (elements: HTMLElement[]): void => {
    let place = 0;
    for (const el of elements) {
      line.unobserve(el);
      edge.unobserve(el);
      window.clearTimeout(timers.get(el));
      if (el.dataset.growState !== 'waiting') continue;
      if (el.getBoundingClientRect().bottom < 0) {
        el.dataset.growState = 'done';
        continue;
      }
      el.style.setProperty('--grow-delay', `${place * STAGGER_MS}ms`);
      place += 1;
      el.dataset.growState = 'growing';
    }
  };

  const line = new IntersectionObserver(
    (entries) =>
      grow(
        entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement),
      ),
    { rootMargin: `${ABOVE} -${LINE}% 0px` },
  );
  const edge = new IntersectionObserver(
    (entries) => {
      const entered: HTMLElement[] = [];
      for (const { target, isIntersecting } of entries) {
        window.clearTimeout(timers.get(target));
        if (isIntersecting) entered.push(target as HTMLElement);
      }
      if (entered.length === 0) return;
      const timer = window.setTimeout(() => grow(entered), LINGER_MS);
      for (const el of entered) timers.set(el, timer);
    },
    { rootMargin: `${ABOVE} 0px 0px` },
  );

  for (const el of waiting) {
    el.dataset.growState = 'waiting';
    el.addEventListener('animationend', (event) => {
      if (event.target !== el || event.animationName !== 'grow') return;
      el.dataset.growState = 'done';
    });
    line.observe(el);
    edge.observe(el);
  }
}
