/**
 * The scroll reveal: a marked element below the screen waits at half size and grows to full size as it
 * comes in. The size, the curve and the first screen's own version are in global.css ("Things arrive").
 *
 * An element that is on the screen when this runs is left alone: the visitor has already seen it, and
 * shrinking it again would flash. Without scripts, or with reduced motion, everything is at full size.
 */

/** Elements that grow, and the children of the groups that grow one by one. */
const GROW_SELECTOR = '[data-grow], [data-grow-each] > *';

/** An element grows once its top is this share of the screen above the bottom edge, where it can be seen. */
export const LINE = 15;
/** On a slow scroll it grows this long after it entered, so nothing rests at half size at the edge. */
export const LINGER_MS = 350;
/** The wait of each element of a batch, in reading order. The later ones share the last value. */
const STAGGER_MS = [0, 50, 90, 120] as const;

/** Everything above the line counts as in view, so an element a jump has passed is reported too. */
const ABOVE = '99999px 0px';

/** Prepares the elements below the screen and grows each one once, as it comes in. */
export function initGrow(root: ParentNode = document): void {
  if (
    typeof IntersectionObserver === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;

  const waiting = [...root.querySelectorAll<HTMLElement>(GROW_SELECTOR)].filter(
    (el) => el.getBoundingClientRect().top >= window.innerHeight,
  );
  if (waiting.length === 0) return;

  const timers = new Map<Element, number>();

  const grow = (elements: HTMLElement[]): void => {
    let place = 0;
    for (const el of elements) {
      line.unobserve(el);
      edge.unobserve(el);
      window.clearTimeout(timers.get(el));
      if (el.dataset.growState !== 'waiting') continue;
      if (el.getBoundingClientRect().bottom < 0) {
        delete el.dataset.growState;
        continue;
      }
      const delay = STAGGER_MS[Math.min(place, STAGGER_MS.length - 1)];
      place += 1;
      el.style.setProperty('--grow-delay', `${delay}ms`);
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
      delete el.dataset.growState;
      el.style.removeProperty('--grow-delay');
    });
    line.observe(el);
    edge.observe(el);
  }
}
