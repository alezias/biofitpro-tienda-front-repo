// The compact buy bar of the product page on a phone (`mobileBar: "compact"`). The shipped setting is the labeled
// bar, and a built page cannot switch the style, so these specs read a second copy of the site built with the
// compact bar (tooling/e2e-compact-bar-site.ts). One row, at most 72 px plus the bottom inset of the screen; the
// round WhatsApp control still has its name; and the bar leaves the last related product uncovered.
import type { Locator, Page } from '@playwright/test';
import { productPageCopy, productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';
import { settledBox } from './support/layout';
import { COMPACT_ORIGIN } from './support/sites';

const MAX_ROW = 72;

test.describe('the compact buy bar on a phone @mobile', () => {
  // Reveals show at once, so the bar is never measured while its section is still sliding in.
  test.use({ baseURL: COMPACT_ORIGIN, reducedMotion: 'reduce' });

  const bar = (page: Page): Locator =>
    page.locator('[data-product-bar="compact"]');

  /** The bottom inset of the screen in CSS pixels: 0 on a screen without a notch or a gesture bar. */
  const bottomInset = (page: Page): Promise<number> =>
    page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.paddingBottom = 'env(safe-area-inset-bottom)';
      document.body.append(probe);
      const inset = Number.parseFloat(getComputedStyle(probe).paddingBottom);
      probe.remove();
      return inset;
    });

  test('is one row of at most 72 px plus the bottom inset, stuck to the bottom of the screen', async ({
    page,
  }) => {
    await page.goto(`/producto/${productWithFlavours().handle}/`);
    const box = await settledBox(bar(page));
    const inset = await bottomInset(page);
    const viewport = page.viewportSize();
    expect(box.height).toBeLessThanOrEqual(MAX_ROW + inset);
    expect(box.y + box.height).toBeCloseTo(viewport?.height ?? 0, 0);

    // The stepper, the add button and the WhatsApp control share the row: each is inside the bar's band.
    const controls = [
      bar(page).locator('[data-quantity]'),
      bar(page).locator('[data-add-to-cart]'),
      bar(page).locator('[data-order-whatsapp]'),
    ];
    for (const control of controls) {
      const rect = await settledBox(control);
      expect(rect.y).toBeGreaterThanOrEqual(box.y);
      expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);
      expect(rect.height).toBeLessThanOrEqual(MAX_ROW);
    }
  });

  test('keeps the name "Pedir por WhatsApp" on the icon-only control', async ({
    page,
  }) => {
    const label = productPageCopy().orderWhatsapp;
    await page.goto(`/producto/${productWithFlavours().handle}/`);
    const control = bar(page).getByRole('link', { name: label, exact: true });
    await expect(control).toBeVisible();
    // Icon only: a round control with no written text beside it.
    const box = await settledBox(control);
    expect(box.width).toBeLessThanOrEqual(56);
    expect(await control.innerText()).toBe('');
  });

  test('leaves the last related product uncovered when it is at the bottom of the screen', async ({
    page,
  }) => {
    await page.goto(`/producto/${productWithFlavours().handle}/`);
    const lastCard = page.locator('article[data-handle]:visible').last();
    await expect(lastCard).toBeAttached();
    // The card's bottom edge on the bottom edge of the screen, where a bar stuck to the screen would cover it. The
    // bar belongs to the product column and scrolls away before the related products.
    await lastCard.evaluate((card) => {
      card.scrollIntoView({ block: 'end', behavior: 'instant' });
    });

    const card = await settledBox(lastCard);
    const row = await settledBox(bar(page));
    expect(card.y + card.height).toBeCloseTo(
      page.viewportSize()?.height ?? 0,
      0,
    );
    // The bar and the card do not overlap: one ends before the other starts.
    const apart =
      row.y + row.height <= card.y + 1 || card.y + card.height <= row.y + 1;
    expect(
      apart,
      `the bar (${JSON.stringify(row)}) covers the last related product (${JSON.stringify(card)})`,
    ).toBe(true);
  });
});
