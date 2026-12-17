/**
 * TikTok's creator embed: its script is added to the page only when the card that holds the embed
 * nears the screen. Without JavaScript the card keeps its profile link, so the script is never
 * needed for the card to be useful.
 */

export const TIKTOK_EMBED_SRC = 'https://www.tiktok.com/embed.js';

/** The part of IntersectionObserver the card needs: a constructor that takes a callback. */
export type IntersectionObserverFactory = new (
  callback: (entries: IntersectionObserverEntry[]) => void,
  options: IntersectionObserverInit,
) => IntersectionObserver;

/**
 * Calls `onNear` once, when `target` comes within 200 px of the screen. Where the browser has no
 * IntersectionObserver, it calls `onNear` at once, so the embed still loads. Pass null to take that
 * path on purpose.
 */
export function observeOnce(
  target: Element,
  onNear: () => void,
  Observer: IntersectionObserverFactory | null = globalThis.IntersectionObserver,
): void {
  if (!Observer) {
    onNear();
    return;
  }
  const observer = new Observer(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onNear();
    },
    { rootMargin: '200px 0px' },
  );
  observer.observe(target);
}

/** Adds TikTok's embed script to the document, once per call, as an async script. */
export function loadEmbedScript(
  doc: Document,
  src: string = TIKTOK_EMBED_SRC,
): void {
  const script = doc.createElement('script');
  script.src = src;
  script.async = true;
  doc.body.append(script);
}
