// Press feedback: a button, a chip or a clickable card shrinks a little while it is held. Only a browser shows
// what is pressed, so it is checked here. The pointer leaves before it is let go, so nothing is clicked.
import type { Locator, Page } from '@playwright/test';
import { productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

/** Holds the pointer on the middle of the element while `check` runs, then lets go away from it. */
async function whilePressed(
  page: Page,
  target: Locator,
  check: () => Promise<void>,
): Promise<void> {
  await target.hover();
  await page.mouse.down();
  await check();
  await page.mouse.move(0, 0);
  await page.mouse.up();
}

test('a chip and a card shrink while pressed, and a button in a card shrinks alone', async ({
  page,
}) => {
  await page.goto('/tienda/');
  const chip = page.locator('main nav a[data-press="chip"]').first();
  await whilePressed(page, chip, () => expect(chip).toHaveCSS('scale', '0.93'));
  await expect(chip).toHaveCSS('scale', 'none');

  const card = page
    .locator('article[data-press="card"]:visible')
    .filter({ has: page.locator('button[data-quick-add]:enabled') })
    .first();
  await card.scrollIntoViewIfNeeded();
  await whilePressed(page, card, () => expect(card).toHaveCSS('scale', '0.96'));

  const add = card.locator('button[data-quick-add]');
  await whilePressed(page, add, async () => {
    await expect(add).not.toHaveCSS('scale', 'none');
    await expect(card).toHaveCSS('scale', 'none');
  });
});

/** The middle of what is drawn of a button of the buy bar: its color, where its own box lets it show. */
async function drawnMiddle(button: Locator): Promise<{ x: number; y: number }> {
  return button.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const color = (
      element.querySelector('[data-bar-fill]') ?? element
    ).getBoundingClientRect();
    const left = Math.max(box.left, color.left);
    const right = Math.min(box.right, color.right);
    return { x: (left + right) / 2, y: box.top + box.height / 2 };
  });
}

test('a pressed button of the stuck buy bar does not slide @mobile', async ({
  page,
}) => {
  await page.goto(`/producto/${productWithFlavours().handle}/`);
  const bar = page.locator('[data-product-bar]');
  const screen = await page.evaluate(() => window.innerWidth);
  await expect(bar).toHaveAttribute('data-bar-state', 'stuck');
  for (const selector of ['[data-add-to-cart]', '[data-order-whatsapp]']) {
    const button = bar.locator(`${selector} :is(a, button)`);
    // Read once the bar has stopped moving.
    await button.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished)),
    );
    const before = await drawnMiddle(button);
    // The pointer goes to the middle of what is drawn, kept clear of the screen's edge.
    await page.mouse.move(Math.min(before.x, screen - 30), before.y);
    await page.mouse.down();
    await expect(button).not.toHaveCSS('scale', 'none');
    const pressed = await drawnMiddle(button);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    expect(Math.abs(pressed.x - before.x)).toBeLessThan(2);
  }
});

test('a flavour of a product shrinks while pressed', async ({ page }) => {
  await page.goto(`/producto/${productWithFlavours().handle}/`);
  const flavour = page.locator('button[data-variant-id]:enabled').first();
  await whilePressed(page, flavour, () =>
    expect(flavour).toHaveCSS('scale', '0.93'),
  );
});

test('a category of the empty cart shrinks while pressed', async ({ page }) => {
  await page.goto('/');
  await page.locator('#cart-button').click();
  const chip = page.locator('#cart-empty a[data-press="chip"]').last();
  await whilePressed(page, chip, () => expect(chip).toHaveCSS('scale', '0.93'));
});
