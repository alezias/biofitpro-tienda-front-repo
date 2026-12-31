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
 * The least height, in pixels, of a frame that shows the embed. TikTok's script grows its frame to the
 * embed's height (390 px or more) once the embed has drawn. A frame it never sizes, such as one that
 * loaded an error page, stays short: a browser's default frame is 150 px tall.
 */
export const TIKTOK_MIN_FRAME_HEIGHT = 300;

/** The part of ResizeObserver the card needs: a constructor that takes a callback. */
export type ResizeObserverFactory = new (
  callback: () => void,
) => Pick<ResizeObserver, 'observe' | 'disconnect'>;

/** Whether `frame` is tall enough to show the embed (see TIKTOK_MIN_FRAME_HEIGHT). */
function isShown(frame: HTMLIFrameElement): boolean {
  return frame.getBoundingClientRect().height >= TIKTOK_MIN_FRAME_HEIGHT;
}

/**
 * Calls `onLoaded` once, when the embed's frame inside `card` has loaded its page and grown to the
 * embed's height. The embed script adds the frame later, so this watches `card` until a frame appears.
 * A load of a blank frame, before the script gives it an address, does not count. A frame that loads but
 * stays short (an error page, a refused frame) does not count either, so the placeholder stays over it.
 * Where the browser has no ResizeObserver, the load alone counts; pass null to take that path on purpose.
 */
export function onEmbedLoaded(
  card: Element,
  onLoaded: () => void,
  Observer: MutationObserverFactory = globalThis.MutationObserver,
  Resize: ResizeObserverFactory | null = globalThis.ResizeObserver ?? null,
): void {
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    observer.disconnect();
    onLoaded();
  };
  const whenShown = (frame: HTMLIFrameElement) => {
    if (isShown(frame) || Resize === null) {
      finish();
      return;
    }
    const sizes = new Resize(() => {
      if (!isShown(frame)) return;
      sizes.disconnect();
      finish();
    });
    sizes.observe(frame);
  };
  const watched = new WeakSet<HTMLIFrameElement>();
  const watchFrames = () => {
    for (const frame of card.querySelectorAll('iframe')) {
      if (watched.has(frame)) continue;
      watched.add(frame);
      frame.addEventListener('load', () => {
        if (hasAddress(frame)) whenShown(frame);
      });
    }
  };
  const observer = new Observer(watchFrames);
  observer.observe(card, { childList: true, subtree: true });
  watchFrames();
}

/** The cards already started, so a second start loads the embed once. */
const started = new WeakSet<Element>();

/** Starts the document's TikTok card, if it has one: the embed loads when the card nears the screen. */
export function startTikTok(doc: Document = document): void {
  const card = doc.querySelector('[data-tiktok-card]');
  if (!card || started.has(card)) return;
  started.add(card);
  onEmbedLoaded(card, () => card.setAttribute('data-tiktok-ready', ''));
  observeOnce(card, () => {
    loadEmbedScript(doc);
    markStalled(card);
  });
}

/**
 * Viewport ranges where each placeholder screenshot is shown. The live embed lays itself out by the
 * width of its card, and the card is narrow in a phone column, wide in a tablet column and narrow
 * again once the page splits in two columns at 768 px. From a card about 520 px wide the embed shows
 * its wide layout; below that it shows the narrow one, with larger tiles as the card grows. The
 * ranges are written out in full so Tailwind finds the classes. Tailwind's `max-` variants mean
 * "narrower than", so a range ends at the width where the next one begins (`max-[600px]` covers up to 599).
 */
const SHOWN_IN = {
  mobile: {
    block: 'max-[600px]:block min-[768px]:max-[1200px]:block',
    flex: 'max-[600px]:flex min-[768px]:max-[1200px]:flex',
  },
  desktop: {
    block: 'min-[600px]:max-[768px]:block min-[1200px]:block',
    flex: 'min-[600px]:max-[768px]:flex min-[1200px]:flex',
  },
} as const;

/** Which placeholder screenshots the copy gives. */
export interface SnapshotPresence {
  mobile: boolean;
  desktop: boolean;
}

/** The classes that show each part of the placeholder in its own viewport ranges, and hide it elsewhere. */
export interface SnapshotClasses {
  mobile: string;
  desktop: string;
  /** The coded placeholder (handle and video covers), shown in every range that has no screenshot. */
  fallback: string;
}

/**
 * Display classes for the two screenshots and the coded placeholder. A screenshot shows in its ranges
 * only; the coded placeholder takes the ranges of a missing screenshot, so every width shows exactly one
 * of them. Only the browser downloads what is shown, as the images load lazily.
 */
export function snapshotClasses(present: SnapshotPresence): SnapshotClasses {
  const missing: string[] = [];
  if (!present.mobile) missing.push(SHOWN_IN.mobile.flex);
  if (!present.desktop) missing.push(SHOWN_IN.desktop.flex);
  return {
    mobile: `hidden ${SHOWN_IN.mobile.block}`,
    desktop: `hidden ${SHOWN_IN.desktop.block}`,
    fallback:
      missing.length === 2 ? 'flex' : `hidden ${missing.join(' ')}`.trimEnd(),
  };
}
