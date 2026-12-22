// A jump straight to the footer of Inicio on a short screen skips every reveal target. They are above the
// screen and were never in view, so they are shown at once, and scrolling back up finds nothing hidden and
// nothing that moves.
import { expect, test } from './support/fixtures';

const REVEALED = '[data-motion-move], [data-motion-move="cascade"] > *';

test('jumping to the footer and scrolling back up: nothing is hidden and nothing replays', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 360 });
  await page.goto('/');

  const hidden = (): Promise<number> =>
    page.evaluate(
      (selector) =>
        [...document.querySelectorAll<HTMLElement>(selector)].filter(
          (el) => el.style.opacity !== '' || el.style.transform !== '',
        ).length,
      REVEALED,
    );
  expect(await hidden()).toBeGreaterThan(0);

  await page.evaluate(() =>
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    }),
  );
  await expect.poll(hidden).toBe(0);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const moving = await page.evaluate(
    (selector) =>
      [...document.querySelectorAll<HTMLElement>(selector)].filter(
        (el) => el.getAnimations().length > 0,
      ).length,
    REVEALED,
  );
  expect(moving).toBe(0);
  expect(await hidden()).toBe(0);
});
