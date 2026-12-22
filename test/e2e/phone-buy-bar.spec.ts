// The compact buy bar of the product page on a phone (`mobileBar: "compact"`). The shipped setting is the labeled
// bar, and a built page cannot switch the style, so these specs read a second copy of the site built with the
// compact bar (tooling/e2e-compact-bar-site.ts). One row, at most 72 px plus the bottom inset of the screen; the
// round WhatsApp control still has its name; and the bar leaves the last related product uncovered.
import type { Locator, Page } from '@playwright/test';
import { productPageCopy, productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';
import { COMPACT_ORIGIN } from './support/sites';

const MAX_ROW = 72;

test.describe('the compact buy bar on a phone @mobile', () => {
  test.use({ baseURL: COMPACT_ORIGIN });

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
    const box = await bar(page).boundingBox();
    if (!box) throw new Error('The compact bar is not on the page');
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
      const rect = await control.boundingBox();
      if (!rect) throw new Error('A control of the bar is not displayed');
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
    const box = await control.boundingBox();
    expect(box?.width).toBeLessThanOrEqual(56);
    expect(await control.innerText()).toBe('');
  });

  test('leaves the last related product uncovered at the end of the page', async ({
    page,
  }) => {
    await page.goto(`/producto/${productWithFlavours().handle}/`);
    const lastCard = page.locator('article[data-handle]:visible').last();
    await expect(lastCard).toBeAttached();
    await lastCard.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight });
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            Math.ceil(window.scrollY + window.innerHeight) >=
            document.documentElement.scrollHeight,
        ),
      )
      .toBe(true);

    const card = await lastCard.boundingBox();
    const row = await bar(page).boundingBox();
    if (!card || !row) throw new Error('The card or the bar is not displayed');
    // The bar and the card do not overlap: one ends before the other starts.
    const apart =
      row.y + row.height <= card.y + 1 || card.y + card.height <= row.y + 1;
    expect(
      apart,
      `the bar (${JSON.stringify(row)}) covers the last related product (${JSON.stringify(card)})`,
    ).toBe(true);
  });
});
