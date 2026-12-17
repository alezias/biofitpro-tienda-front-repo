// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import {
  type IntersectionObserverFactory,
  loadEmbedScript,
  observeOnce,
  TIKTOK_EMBED_SRC,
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
  it('observes the target with a 200 px margin and waits until it is near', () => {
    const target = document.createElement('div');
    const onNear = vi.fn();
    const { Observer, state } = fakeObserver();
    observeOnce(target, onNear, Observer);
    expect(state.observed).toEqual([target]);
    expect(state.options).toEqual({ rootMargin: '200px 0px' });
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
