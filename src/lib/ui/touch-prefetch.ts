/**
 * Prefetch for screens with no hover. Astro's `hover` strategy never fires on a phone, so the category
 * chips (links marked data-astro-prefetch="hover" inside a nav in the page content) are prefetched as
 * they scroll into view instead: only the chips on screen, not all of them. Cards and the header menu
 * are left to the tap or hover that Astro already handles. The prefetch function skips other origins,
 * the page itself, links already fetched, and data-saver and slow connections.
 */

/** The links that are prefetched when they come into view. */
export const TOUCH_PREFETCH_SELECTOR =
  'main nav a[data-astro-prefetch="hover"]';
/** The media query that is true on a screen where nothing can hover. */
export const NO_HOVER_QUERY = '(hover: none)';

export type IntersectionObserverFactory = new (
  callback: (entries: IntersectionObserverEntry[]) => void,
) => IntersectionObserver;

export interface TouchPrefetchOptions {
  /** The document or element whose links are watched. */
  root?: ParentNode;
  /** The observer constructor; pass null when the browser has none. */
  Observer?: IntersectionObserverFactory | null;
  /** Whether the screen has no hover. Read from matchMedia when omitted. */
  noHover?: boolean;
}

function hasNoHover(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia(NO_HOVER_QUERY).matches
  );
}

/** Prefetches each chip link with `prefetch` when it first comes into view, on a screen with no hover. */
export function initTouchPrefetch(
  prefetch: (url: string) => void,
  options: TouchPrefetchOptions = {},
): void {
  const noHover = options.noHover ?? hasNoHover();
  const Observer =
    options.Observer === undefined
      ? (globalThis.IntersectionObserver ?? null)
      : options.Observer;
  if (!noHover || !Observer) return;
  const root = options.root ?? document;
  const observer = new Observer((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const anchor = entry.target as HTMLAnchorElement;
      observer.unobserve(anchor);
      prefetch(anchor.href);
    }
  });
  for (const anchor of root.querySelectorAll<HTMLAnchorElement>(
    TOUCH_PREFETCH_SELECTOR,
  ))
    observer.observe(anchor);
}
