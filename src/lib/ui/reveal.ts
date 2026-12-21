/**
 * Reveals: each marked element fades up the first time it is on screen, including the ones already
 * in view when the page loads. Mark an element with data-reveal, or mark a list or grid with
 * data-reveal-group and each of its direct children is revealed on its own, one after another.
 * Never nest one marked element inside another: their rises would add up.
 *
 * Elements that become visible in the same moment (the top of the page on load, a row of blocks
 * entering the screen) start 50 ms apart, up to three steps, so they arrive as a sequence. Distance
 * and duration are not set here: the page's data-motion value picks them in the stylesheet.
 *
 * The markup ships visible, so the content never depends on JavaScript. When scripting runs and
 * the visitor has no reduced-motion preference, a tiny inline script in the document head sets the
 * REVEAL_FLAG_CLASS flag on <html>, and the stylesheet hides the marked elements from the first
 * paint, so nothing paints and then vanishes while this module loads. This module then takes over:
 * it marks what it observes as pending, then shown, and removes the flag in the same task, so the
 * hand-over never paints. The head script also removes the flag after REVEAL_FLAG_TIMEOUT_MS, so a
 * module that is blocked, slow or broken never leaves content hidden on screen, and print always
 * shows it. Reduced motion leaves every element visible and observes nothing.
 */

const REVEAL_SELECTOR = '[data-reveal], [data-reveal-group] > *';
export const REVEAL_PENDING = 'pending';
export const REVEAL_SHOWN = 'shown';
/** The gap between two elements revealed in the same moment, in milliseconds. */
export const REVEAL_STEP_MS = 50;
/** The most steps a sequence grows to; later elements share the last delay. */
export const REVEAL_MAX_STEPS = 3;
/** The class on <html> that hides the marked elements until this module takes over. */
export const REVEAL_FLAG_CLASS = 'js-reveal';
/** How long the flag may stay on before the head script removes it, in milliseconds. */
export const REVEAL_FLAG_TIMEOUT_MS = 3000;

/**
 * The script that sits inline in the document head. Only when scripting runs, IntersectionObserver
 * exists and the visitor has no reduced-motion preference does it set the flag; the timer, armed
 * first, removes it again so content never stays hidden on screen, and print always shows it. Any
 * error leaves the flag unset.
 */
export const REVEAL_PREHIDE_SCRIPT = `try{var d=document.documentElement;if('IntersectionObserver' in window&&(typeof matchMedia!=='function'||!matchMedia('(prefers-reduced-motion: reduce)').matches)){setTimeout(function(){d.classList.remove('${REVEAL_FLAG_CLASS}')},${REVEAL_FLAG_TIMEOUT_MS});d.classList.add('${REVEAL_FLAG_CLASS}')}}catch(e){}`;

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
  /** The element that carries REVEAL_FLAG_CLASS. The document element when omitted. */
  flagElement?: Element;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Marks every target under `root` as shown. */
function showAll(root: ParentNode): void {
  for (const target of root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR))
    target.setAttribute('data-reveal', REVEAL_SHOWN);
}

/**
 * Reveals the marked elements under `root`, once each, as they come into view. Takes over from the
 * head script's flag: the flag is removed when this returns, and if setup throws, every target is
 * shown before the error propagates.
 */
export function initReveal(options: RevealOptions = {}): void {
  const root = options.root ?? document;
  const flagElement = options.flagElement ?? document.documentElement;
  try {
    observeTargets(root, options);
  } catch (error) {
    showAll(root);
    throw error;
  } finally {
    flagElement.classList.remove(REVEAL_FLAG_CLASS);
  }
}

function observeTargets(root: ParentNode, options: RevealOptions): void {
  const targets = Array.from(
    root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR),
  );
  if (targets.length === 0) return;

  const reduced = options.reducedMotion ?? prefersReducedMotion();
  const Observer =
    options.Observer === undefined
      ? (globalThis.IntersectionObserver ?? null)
      : options.Observer;
  if (reduced || !Observer) {
    showAll(root);
    return;
  }

  let remaining = targets.length;
  const show = (target: HTMLElement, step: number): void => {
    target.style.setProperty(
      '--reveal-delay',
      `${Math.min(step, REVEAL_MAX_STEPS) * REVEAL_STEP_MS}ms`,
    );
    target.setAttribute('data-reveal', REVEAL_SHOWN);
  };

  const observer = new Observer(
    (entries) => {
      if (remaining === 0) return;
      // An entry arrives with the others of its moment: they start in document order, one step apart.
      // An element already above the screen (the page opened scrolled down) shows at once, uncounted.
      const arriving: HTMLElement[] = [];
      for (const entry of entries) {
        const target = entry.target as HTMLElement;
        if (target.getAttribute('data-reveal') === REVEAL_SHOWN) continue;
        if (entry.isIntersecting) {
          arriving.push(target);
          continue;
        }
        if (entry.boundingClientRect.top >= 0) continue;
        show(target, 0);
        observer.unobserve(target);
        remaining -= 1;
      }
      arriving.sort((a, b) => targets.indexOf(a) - targets.indexOf(b));
      for (const [step, target] of arriving.entries()) {
        show(target, step);
        observer.unobserve(target);
        remaining -= 1;
      }
      if (remaining === 0) observer.disconnect();
    },
    { threshold: 0, rootMargin: '0px 0px 20% 0px' },
  );
  for (const target of targets) {
    target.setAttribute('data-reveal', REVEAL_PENDING);
    observer.observe(target);
  }
}
