/**
 * TikTok's creator embed: its script is added to the page only when the card that holds the embed
 * nears the screen. Until the embed's frame has loaded, the card shows a placeholder with the
 * profile link, so the card is useful without the script and never looks empty while it loads.
 */

export const TIKTOK_EMBED_SRC = 'https://www.tiktok.com/embed.js';

/**
 * How far from the screen the card starts loading the embed. The embed takes a few seconds to
 * appear, so it starts about one and a half screens early, while the visitor is still scrolling.
 */
export const TIKTOK_NEAR_MARGIN = '1200px 0px';

/** The part of IntersectionObserver the card needs: a constructor that takes a callback. */
export type IntersectionObserverFactory = new (
  callback: (entries: IntersectionObserverEntry[]) => void,
  options: IntersectionObserverInit,
) => IntersectionObserver;

/**
 * Calls `onNear` once, when `target` comes within `TIKTOK_NEAR_MARGIN` of the screen. Where the browser has no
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
    { rootMargin: TIKTOK_NEAR_MARGIN },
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

/**
 * How long, after the script is asked for, the placeholder may look like it is loading. Past that, the
 * embed is taken as blocked or failed, and the placeholder stays as a still link to the profile.
 */
export const TIKTOK_STALL_MS = 10_000;

/**
 * Marks `card` with `data-tiktok-stalled` after `delayMs`, unless the embed has loaded by then
 * (`data-tiktok-ready`). The placeholder stops its loading pulse under that mark, so a blocked embed
 * does not look like it is loading for ever.
 */
export function markStalled(
  card: Element,
  delayMs: number = TIKTOK_STALL_MS,
  schedule: (callback: () => void, ms: number) => unknown = setTimeout,
): void {
  schedule(() => {
    if (!card.hasAttribute('data-tiktok-ready')) {
      card.setAttribute('data-tiktok-stalled', '');
    }
  }, delayMs);
}

/** The part of MutationObserver the card needs: a constructor that takes a callback. */
export type MutationObserverFactory = new (
  callback: () => void,
) => Pick<MutationObserver, 'observe' | 'disconnect'>;

/** Whether `frame` points at a real page; a frame with no address loads a blank page first. */
function hasAddress(frame: HTMLIFrameElement): boolean {
  const src = frame.getAttribute('src') ?? '';
  return src !== '' && src !== 'about:blank';
}

/**
 * Calls `onLoaded` once, when the embed's frame inside `card` has loaded its page. The embed script
 * adds the frame later, so this watches `card` until a frame appears. A load of a blank frame, before
 * the script gives it an address, does not count.
 */
export function onEmbedLoaded(
  card: Element,
  onLoaded: () => void,
  Observer: MutationObserverFactory = globalThis.MutationObserver,
): void {
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    observer.disconnect();
    onLoaded();
  };
  const watched = new WeakSet<HTMLIFrameElement>();
  const watchFrames = () => {
    for (const frame of card.querySelectorAll('iframe')) {
      if (watched.has(frame)) continue;
      watched.add(frame);
      frame.addEventListener('load', () => {
        if (hasAddress(frame)) finish();
      });
    }
  };
  const observer = new Observer(watchFrames);
  observer.observe(card, { childList: true, subtree: true });
  watchFrames();
}
