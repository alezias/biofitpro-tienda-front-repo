// A fast flick down Inicio never leaves a blank hole on the screen: once the flick settles, nothing the
// reveal marks and that is inside the screen is still hidden, on a phone and on a laptop.
import { expect, test } from './support/fixtures';

const REVEALED = '[data-motion-move], [data-motion-move="cascade"] > *';
const STEP = 100;
const STEP_MS = 60;
const STEPS = 30;

for (const [name, size] of [
  ['a phone', { width: 390, height: 844 }],
  ['a laptop', { width: 1440, height: 900 }],
] as const) {
  test(`${name}: after a fast flick nothing on the screen is left hidden`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await page.mouse.move(size.width / 2, size.height / 2);
    // 100 px every 60 ms is about 1600 px/s, over the 800 px/s of the fast-scroll rules.
    for (let step = 0; step < STEPS; step++) {
      await page.mouse.wheel(0, STEP);
      await page.waitForTimeout(STEP_MS);
    }

    await expect
      .poll(() =>
        page.evaluate((selector) => {
          const bottom = window.innerHeight * 0.9;
          return [...document.querySelectorAll<HTMLElement>(selector)].filter(
            (el) => {
              const rect = el.getBoundingClientRect();
              return (
                rect.top < bottom &&
                rect.bottom > 0 &&
                rect.width > 0 &&
                Number(getComputedStyle(el).opacity) < 0.5
              );
            },
          ).length;
        }, REVEALED),
      )
      .toBe(0);
  });
}
