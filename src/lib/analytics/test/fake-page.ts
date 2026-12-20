/** A fake page for the adapter tests: a window object to read and write, and a head that records the scripts added. */
import type { Page } from '../adapter';

export interface FakePage extends Page {
  /** The `src` of every script added to the head, in order. */
  scripts: string[];
  /** The window as a plain object, so a test can read what an adapter put on it. */
  global: Record<string, unknown>;
}

export function fakePage(pathname = '/producto/proteina'): FakePage {
  const scripts: string[] = [];
  const global: Record<string, unknown> = {
    location: { origin: 'https://tienda.example', pathname },
  };
  const doc = {
    createElement: () => ({ async: false, src: '' }),
    head: {
      appendChild: (script: { src: string }) => {
        scripts.push(script.src);
      },
    },
  };
  return {
    win: global as unknown as Window,
    doc: doc as unknown as Document,
    scripts,
    global,
  };
}
