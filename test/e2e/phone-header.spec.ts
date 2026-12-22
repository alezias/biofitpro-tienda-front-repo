// The sticky header on a phone: on every kind of page, after the page has been scrolled, the header's top is at the
// top of the screen, and the visual viewport has not been panned away from the layout (a header "cut off" at the top
// is the symptom of that). A cheap guard against every change that would make the header scroll away.
import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { pagesToCheck } from './support/pages';

interface HeaderPosition {
  top: number;
  panned: number;
  scrolled: number;
}

const position = (page: Page): Promise<HeaderPosition> =>
  page.evaluate(() => ({
    top:
      document.getElementById('site-header')?.getBoundingClientRect().top ??
      Number.NaN,
    panned: window.visualViewport?.offsetTop ?? 0,
    scrolled: window.scrollY,
  }));

test.describe('the sticky header on a phone @mobile', () => {
  // Reveals show at once, so scrolling never starts an animation under the header.
  test.use({ reducedMotion: 'reduce' });

  for (const { name, path, ready } of pagesToCheck()) {
    test(`on ${name} its top stays at 0 after a scroll`, async ({ page }) => {
      await page.goto(path);
      await ready?.(page);
      // A third of the way down, then the end of the page.
      for (const share of [0.33, 1]) {
        await page.evaluate((fraction) => {
          const room =
            document.documentElement.scrollHeight - window.innerHeight;
          window.scrollTo({ top: room * fraction, behavior: 'instant' });
        }, share);
        const room = await page.evaluate(
          () => document.documentElement.scrollHeight - window.innerHeight,
        );
        if (room > 0)
          await expect
            .poll(async () => (await position(page)).scrolled)
            .toBeGreaterThan(0);
        const { top, panned } = await position(page);
        expect(top, `the header's top on ${name} at ${share * 100}%`).toBe(0);
        expect(panned).toBe(0);
      }
    });
  }
});
