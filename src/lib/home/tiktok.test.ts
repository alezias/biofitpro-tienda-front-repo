// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  type IntersectionObserverFactory,
  loadEmbedScript,
  markStalled,
  observeOnce,
  onEmbedLoaded,
  snapshotClasses,
  startTikTok,
  TIKTOK_EMBED_SRC,
  TIKTOK_MIN_FRAME_HEIGHT,
  TIKTOK_NEAR_MARGIN,
  TIKTOK_STALL_MS,
} from './tiktok';

type Callback = (entries: IntersectionObserverEntry[]) => void;

/** A fake observer that keeps its callback, so a test can report when the target is near. */
function fakeObserver() {
  const state: {
    callback: Callback | undefined;
    observed: Element[];
    disconnected: number;
    options: IntersectionObserverInit | undefined;
  } = {
    callback: undefined,
    observed: [],
    disconnected: 0,
    options: undefined,
  };
  const Observer = class {
    constructor(callback: Callback, options: IntersectionObserverInit) {
      state.callback = callback;
      state.options = options;
    }
    observe(target: Element) {
      state.observed.push(target);
    }
    disconnect() {
      state.disconnected += 1;
    }
  } as unknown as IntersectionObserverFactory;
  return { Observer, state };
}

function entry(isIntersecting: boolean): IntersectionObserverEntry {
  return { isIntersecting } as IntersectionObserverEntry;
}

describe('observeOnce', () => {
  it('observes the target with a 1200 px margin and waits until it is near', () => {
    const target = document.createElement('div');
    const onNear = vi.fn();
    const { Observer, state } = fakeObserver();
    observeOnce(target, onNear, Observer);
    expect(state.observed).toEqual([target]);
    expect(state.options).toEqual({ rootMargin: '1200px 0px' });
    expect(TIKTOK_NEAR_MARGIN).toBe('1200px 0px');
    expect(onNear).not.toHaveBeenCalled();
  });

  it('calls onNear once, disconnects, and ignores later reports', () => {
    const onNear = vi.fn();
    const { Observer, state } = fakeObserver();
    observeOnce(document.createElement('div'), onNear, Observer);
    state.callback?.([entry(false)]);
    expect(onNear).not.toHaveBeenCalled();
    expect(state.disconnected).toBe(0);
    state.callback?.([entry(false), entry(true)]);
    expect(onNear).toHaveBeenCalledTimes(1);
    expect(state.disconnected).toBe(1);
  });

  it('calls onNear at once where the browser has no IntersectionObserver', () => {
    const onNear = vi.fn();
    observeOnce(document.createElement('div'), onNear, null);
    expect(onNear).toHaveBeenCalledTimes(1);
  });
});

describe('loadEmbedScript', () => {
  /** A document whose body keeps what is appended; the scripts are never connected, so never fetched. */
  function fakeDocument() {
    const appended: Node[] = [];
    const doc = {
      createElement: (tag: string) => document.createElement(tag),
      body: { append: (...nodes: Node[]) => appended.push(...nodes) },
    } as unknown as Document;
    return { doc, appended };
  }

  it('appends TikTok embed.js as an async script to the body', () => {
    const { doc, appended } = fakeDocument();
    loadEmbedScript(doc);
    expect(appended).toHaveLength(1);
    const script = appended[0] as HTMLScriptElement;
    expect(script.getAttribute('src')).toBe(TIKTOK_EMBED_SRC);
    expect(script.async).toBe(true);
  });

  it('uses the embed address the page gives', () => {
    const { doc, appended } = fakeDocument();
    loadEmbedScript(doc, 'https://example.test/embed.js');
    expect((appended[0] as HTMLScriptElement).getAttribute('src')).toBe(
      'https://example.test/embed.js',
    );
  });
});

describe('onEmbedLoaded', () => {
  /** A card as the page has it before the embed script runs. It stays out of the document, so happy-dom never tries to load its frames. */
  function makeCard(): HTMLElement {
    const card = document.createElement('div');
    card.append(document.createElement('blockquote'));
    return card;
  }

  /** A frame with the given address (none when `src` is undefined), as tall as `height` says: the embed's own height by default. */
  function makeFrame(src?: string, height = 496): HTMLIFrameElement {
    const frame = document.createElement('iframe');
    if (src !== undefined) frame.setAttribute('src', src);
    setHeight(frame, height);
    return frame;
  }

  /** Makes the frame report `height` as its drawn height. */
  function setHeight(frame: HTMLIFrameElement, height: number): void {
    frame.getBoundingClientRect = () => new DOMRect(0, 0, 300, height);
  }

  /** A ResizeObserver whose callback the test runs by hand. */
  function fakeResize() {
    const state: {
      callback: (() => void) | undefined;
      observed: Element[];
      disconnected: number;
    } = { callback: undefined, observed: [], disconnected: 0 };
    const Resize = class {
      constructor(callback: () => void) {
        state.callback = callback;
      }
      observe(target: Element) {
        state.observed.push(target);
      }
      disconnect() {
        state.disconnected += 1;
      }
    };
    return { Resize, state };
  }

  const EMBED = 'https://www.tiktok.com/embed/@biofitpro.ec';

  /** Waits for MutationObserver callbacks, which run as microtasks. */
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('calls onLoaded once the frame that the script adds has loaded its page', async () => {
    const card = makeCard();
    const onLoaded = vi.fn();
    onEmbedLoaded(card, onLoaded);
    const frame = makeFrame('https://www.tiktok.com/embed/@biofitpro.ec');
    card.querySelector('blockquote')?.append(frame);
    await settle();
    expect(onLoaded).not.toHaveBeenCalled();
    frame.dispatchEvent(new Event('load'));
    expect(onLoaded).toHaveBeenCalledTimes(1);
    frame.dispatchEvent(new Event('load'));
    expect(onLoaded).toHaveBeenCalledTimes(1);
  });

  it('watches a frame that is already in the card', () => {
    const card = makeCard();
    const frame = makeFrame('https://www.tiktok.com/embed/@biofitpro.ec');
    card.append(frame);
    const onLoaded = vi.fn();
    onEmbedLoaded(card, onLoaded);
    frame.dispatchEvent(new Event('load'));
    expect(onLoaded).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no address', undefined],
    ['an empty address', ''],
    ['about:blank', 'about:blank'],
  ])('ignores the load of a frame with %s', (_, src) => {
    const card = makeCard();
    const frame = makeFrame(src);
    card.append(frame);
    const onLoaded = vi.fn();
    onEmbedLoaded(card, onLoaded);
    frame.dispatchEvent(new Event('load'));
    expect(onLoaded).not.toHaveBeenCalled();
    frame.setAttribute('src', 'https://www.tiktok.com/embed/@biofitpro.ec');
    frame.dispatchEvent(new Event('load'));
    expect(onLoaded).toHaveBeenCalledTimes(1);
  });

  it('listens to each frame once, observes the whole card, and stops watching once loaded', () => {
    const card = makeCard();
    const frame = makeFrame('https://www.tiktok.com/embed/@biofitpro.ec');
    card.append(frame);
    const listen = vi.spyOn(frame, 'addEventListener');
    const state: {
      callback: (() => void) | undefined;
      options: MutationObserverInit | undefined;
      disconnected: number;
    } = { callback: undefined, options: undefined, disconnected: 0 };
    const Observer = class {
      constructor(callback: () => void) {
        state.callback = callback;
      }
      observe(_target: Node, options: MutationObserverInit) {
        state.options = options;
      }
      disconnect() {
        state.disconnected += 1;
      }
    };
    const onLoaded = vi.fn();
    onEmbedLoaded(card, onLoaded, Observer);
    state.callback?.();
    expect(listen).toHaveBeenCalledTimes(1);
    expect(state.options).toEqual({ childList: true, subtree: true });
    expect(state.disconnected).toBe(0);
    frame.dispatchEvent(new Event('load'));
    expect(state.disconnected).toBe(1);
  });

  it('keeps waiting while the loaded frame is short, and calls onLoaded once it grows to the embed', () => {
    const card = makeCard();
    const frame = makeFrame(EMBED, 1);
    card.append(frame);
    const onLoaded = vi.fn();
    const { Resize, state } = fakeResize();
    onEmbedLoaded(card, onLoaded, undefined, Resize);
    frame.dispatchEvent(new Event('load'));
    expect(onLoaded).not.toHaveBeenCalled();
    expect(state.observed).toEqual([frame]);
    setHeight(frame, 299);
    state.callback?.();
    expect(onLoaded).not.toHaveBeenCalled();
    setHeight(frame, 300);
    state.callback?.();
    expect(onLoaded).toHaveBeenCalledTimes(1);
    expect(state.disconnected).toBe(1);
  });

  it('never calls onLoaded for a frame that loads but stays short, such as an error page', () => {
    const card = makeCard();
    const frame = makeFrame(EMBED, 150);
    card.append(frame);
    const onLoaded = vi.fn();
    const { Resize, state } = fakeResize();
    onEmbedLoaded(card, onLoaded, undefined, Resize);
    frame.dispatchEvent(new Event('load'));
    state.callback?.();
    expect(onLoaded).not.toHaveBeenCalled();
    expect(state.disconnected).toBe(0);
  });

  it('counts the load alone where the browser has no ResizeObserver', () => {
    const card = makeCard();
    const frame = makeFrame(EMBED, 0);
    card.append(frame);
    const onLoaded = vi.fn();
    onEmbedLoaded(card, onLoaded, undefined, null);
    frame.dispatchEvent(new Event('load'));
    expect(onLoaded).toHaveBeenCalledTimes(1);
  });

  it('sets the least height of a shown frame at 300 px, above a default frame', () => {
    expect(TIKTOK_MIN_FRAME_HEIGHT).toBe(300);
  });
});

describe('markStalled', () => {
  /** Runs the scheduled callback by hand and keeps the delay it was given. */
  function manualSchedule() {
    const state: { run: (() => void) | undefined; ms: number | undefined } = {
      run: undefined,
      ms: undefined,
    };
    const schedule = (callback: () => void, ms: number) => {
      state.run = callback;
      state.ms = ms;
    };
    return { schedule, state };
  }

  it('marks the card as stalled after ten seconds when the embed has not loaded', () => {
    const card = document.createElement('div');
    const { schedule, state } = manualSchedule();
    markStalled(card, undefined, schedule);
    expect(state.ms).toBe(10_000);
    expect(TIKTOK_STALL_MS).toBe(10_000);
    expect(card.hasAttribute('data-tiktok-stalled')).toBe(false);
    state.run?.();
    expect(card.hasAttribute('data-tiktok-stalled')).toBe(true);
  });

  it('leaves a card whose embed has loaded unmarked', () => {
    const card = document.createElement('div');
    const { schedule, state } = manualSchedule();
    markStalled(card, 500, schedule);
    expect(state.ms).toBe(500);
    card.setAttribute('data-tiktok-ready', '');
    state.run?.();
    expect(card.hasAttribute('data-tiktok-stalled')).toBe(false);
  });

  it('uses the real timer by default', () => {
    vi.useFakeTimers();
    try {
      const card = document.createElement('div');
      markStalled(card, 50);
      vi.advanceTimersByTime(49);
      expect(card.hasAttribute('data-tiktok-stalled')).toBe(false);
      vi.advanceTimersByTime(1);
      expect(card.hasAttribute('data-tiktok-stalled')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('snapshotClasses', () => {
  const mobileRanges = ['max-[600px]:', 'min-[768px]:max-[1200px]:'];
  const desktopRanges = ['min-[600px]:max-[768px]:', 'min-[1200px]:'];

  /** The classes of one part that start with `display` after a range, e.g. "max-[600px]:block". */
  const shownIn = (classes: string, display: string) =>
    classes
      .split(' ')
      .filter((name) => name.endsWith(`:${display}`))
      .map((name) => name.slice(0, -display.length));

  it('shows each screenshot in its own ranges only, hidden everywhere else', () => {
    const { mobile, desktop } = snapshotClasses({
      mobile: true,
      desktop: true,
    });

    expect(mobile.split(' ')[0]).toBe('hidden');
    expect(shownIn(mobile, 'block')).toEqual(mobileRanges);
    expect(desktop.split(' ')[0]).toBe('hidden');
    expect(shownIn(desktop, 'block')).toEqual(desktopRanges);
  });

  it('keeps the coded placeholder hidden when both screenshots are there', () => {
    expect(snapshotClasses({ mobile: true, desktop: true }).fallback).toBe(
      'hidden',
    );
  });

  it('shows the coded placeholder in the ranges of the screenshot that is missing', () => {
    const noMobile = snapshotClasses({ mobile: false, desktop: true }).fallback;
    const noDesktop = snapshotClasses({
      mobile: true,
      desktop: false,
    }).fallback;

    expect(noMobile.split(' ')[0]).toBe('hidden');
    expect(shownIn(noMobile, 'flex')).toEqual(mobileRanges);
    expect(noDesktop.split(' ')[0]).toBe('hidden');
    expect(shownIn(noDesktop, 'flex')).toEqual(desktopRanges);
  });

  it('shows the coded placeholder at every width when no screenshot is there', () => {
    expect(snapshotClasses({ mobile: false, desktop: false }).fallback).toBe(
      'flex',
    );
  });

  it('leaves no width without a screenshot range: each range ends where the next begins', () => {
    const { mobile, desktop } = snapshotClasses({
      mobile: true,
      desktop: true,
    });
    const all = [mobile, desktop].join(' ');

    // 0-599 mobile, 600-767 desktop, 768-1199 mobile, 1200 and up desktop.
    expect(all).toContain('max-[600px]:block');
    expect(all).toContain('min-[600px]:max-[768px]:block');
    expect(all).toContain('min-[768px]:max-[1200px]:block');
    expect(all).toContain('min-[1200px]:block');
  });
});

describe('startTikTok', () => {
  it('loads the embed once for a card started twice', () => {
    const doc = document.implementation.createHTMLDocument('redes');
    doc.body.innerHTML = '<div data-tiktok-card></div>';
    // With no IntersectionObserver the card loads the embed at once.
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.useFakeTimers();

    startTikTok(doc);
    startTikTok(doc);

    expect(doc.querySelectorAll('script')).toHaveLength(1);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
