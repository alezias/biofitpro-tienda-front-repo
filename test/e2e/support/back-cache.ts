// What the specs of Back need from the browser's back/forward cache: a record of why the browser did NOT restore a
// page, a wait until the page has no request in flight before it is left (an outstanding request keeps a page out of
// the cache), and one bounded retry when the browser itself dropped the page for a reason that is not the page's:
// a loaded machine under memory pressure evicts cached pages, which showed up only with many workers at once.
import type { Request } from '@playwright/test';
import { expect, test as base } from './fixtures';

/** Reasons that come from the machine, not from the page: the same page is restored on the next try. */
const ENVIRONMENTAL = [
  'CacheLimitPrunedOnCriticalMemoryPressure',
  'CacheFlushed',
  'TimeoutPuttingInCache',
];

interface Explanations {
  explanations?: { reason: string }[];
  children?: Explanations[];
}

const reasonsOf = (tree: Explanations): string[] => [
  ...(tree.explanations ?? []).map((e) => e.reason),
  ...(tree.children ?? []).flatMap(reasonsOf),
];

export interface BackWatch {
  /** Why the browser did not restore a page from the cache, since the last reset; empty when it restored them. */
  notRestored: string[];
  /** Waits until the page has loaded and no request has been in flight for a moment. */
  quiet(): Promise<void>;
  /** Runs `body`; when it fails because the browser dropped a page for a reason of the machine, runs it once more. */
  withRetry(body: () => Promise<void>): Promise<void>;
}

export const test = base.extend<{ back: BackWatch }>({
  back: async ({ page, context }, use) => {
    const inFlight = new Set<Request>();
    page.on('request', (request) => inFlight.add(request));
    page.on('requestfinished', (request) => inFlight.delete(request));
    page.on('requestfailed', (request) => inFlight.delete(request));

    const watch: BackWatch = {
      notRestored: [],
      async quiet() {
        await page.waitForLoadState('load');
        let idle = 0;
        await expect
          .poll(
            async () => {
              idle = inFlight.size === 0 ? idle + 1 : 0;
              await page.waitForTimeout(100);
              return idle;
            },
            {
              // The menu starts prefetching its links when it opens, and the photos load lazily: on a busy machine
              // these are still coming when the spec would leave the page, and an outstanding request keeps a
              // page out of the cache.
              timeout: 20_000,
              message: `requests still in flight before leaving the page: ${[...inFlight].map((request) => request.url()).join(' ')}`,
            },
          )
          .toBeGreaterThanOrEqual(3);
      },
      async withRetry(body) {
        try {
          await body();
        } catch (error) {
          const dropped =
            watch.notRestored.length > 0 &&
            watch.notRestored.every((reason) => ENVIRONMENTAL.includes(reason));
          if (!dropped) throw error;
          // Start again on a clean page: nothing of the first try is left in the storage.
          watch.notRestored = [];
          await page.goto('/');
          await page.evaluate(() => {
            localStorage.clear();
            sessionStorage.clear();
          });
          await body();
        }
      },
    };

    const cdp = await context.newCDPSession(page);
    await cdp.send('Page.enable');
    cdp.on('Page.backForwardCacheNotUsed', (event) => {
      watch.notRestored.push(
        ...reasonsOf(
          event.notRestoredExplanationsTree ?? {
            explanations: event.notRestoredExplanations,
          },
        ),
      );
    });
    await use(watch);
  },
});

export { expect };
