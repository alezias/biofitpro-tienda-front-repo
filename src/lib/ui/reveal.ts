/**
 * Scroll reveals: each element marked with data-reveal rises 12 px and fades in the first time
 * it enters the screen. The markup ships visible, so the content never depends on JavaScript;
 * the script only marks what it observes as pending, then shown. Reduced motion leaves every
 * element visible and observes nothing.
 */

const REVEAL_SELECTOR = '[data-reveal]';
export const REVEAL_PENDING = 'pending';
export const REVEAL_SHOWN = 'shown';

/** The part of IntersectionObserver the reveal needs: a constructor and the two observer methods. */
export type IntersectionObserverFactory = new (
  callback: (entries: IntersectionObserverEntry[]) => void,
  options?: IntersectionObserverInit,
) => IntersectionObserver;

export interface RevealOptions {
  /** The document or element whose marked descendants are revealed. */
  root?: ParentNode;
  /** The observer constructor; pass null to force the fallback that shows everything at once. */
  Observer?: IntersectionObserverFactory | null;
  /** Whether the visitor asked for reduced motion. Read from matchMedia when omitted. */
  reducedMotion?: boolean;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Reveals the marked elements under `root`, once each, as they scroll into view. */
export function initReveal(options: RevealOptions = {}): void {
  const root = options.root ?? document;
  const targets = Array.from(
    root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR),
  );
  if (targets.length === 0) return;

  const showAll = (): void => {
    for (const target of targets)
      target.setAttribute('data-reveal', REVEAL_SHOWN);
  };

  const reduced = options.reducedMotion ?? prefersReducedMotion();
  const Observer =
    options.Observer === undefined
      ? (globalThis.IntersectionObserver ?? null)
      : options.Observer;
  if (reduced || !Observer) {
    showAll();
    return;
  }

  const pending = targets.filter(
    (target) => !(target.getBoundingClientRect().top < window.innerHeight),
  );
  if (pending.length === 0) return;

  let remaining = pending.length;
  const observer = new Observer(
    (entries) => {
      if (remaining === 0) return;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const target = entry.target as HTMLElement;
        if (target.getAttribute('data-reveal') === REVEAL_SHOWN) continue;
        target.setAttribute('data-reveal', REVEAL_SHOWN);
        observer.unobserve(target);
        remaining -= 1;
      }
      if (remaining === 0) observer.disconnect();
    },
    { threshold: 0, rootMargin: '0px 0px -10% 0px' },
  );
  for (const target of pending) {
    target.setAttribute('data-reveal', REVEAL_PENDING);
    observer.observe(target);
  }
}
