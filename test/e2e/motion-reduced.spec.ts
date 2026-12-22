// A visitor who turns reduced motion on while Inicio is open gets the finished page at once: nothing the
// reveal still hides stays hidden, and scrolling afterwards starts no movement.
import { expect, test } from './support/fixtures';

const REVEALED = '[data-motion-move], [data-motion-move="cascade"] > *';

test('turning reduced motion on while the page is open shows everything at once', async ({
  page,
}) => {
  /** How many marked elements still carry an inline opacity or transform from the reveal. */
  const stillHidden = (): Promise<number> =>
    page.evaluate(
      (selector) =>
        [...document.querySelectorAll<HTMLElement>(selector)].filter(
          (el) => el.style.opacity !== '' || el.style.transform !== '',
        ).length,
      REVEALED,
    );

  await page.goto('/');
  expect(await stillHidden()).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(stillHidden).toBe(0);

  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(300);
  const moving = await page.evaluate(
    (selector) =>
      [...document.querySelectorAll<HTMLElement>(selector)].filter(
        (el) => el.getAnimations().length > 0,
      ).length,
    REVEALED,
  );
  expect(moving).toBe(0);
});
