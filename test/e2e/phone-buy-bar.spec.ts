// The product page's compact buy bar on a phone: one row stuck to the bottom of the screen that turns into the
// labeled bar as the page scrolls to the bar's place, and back. Only what a real browser shows is checked here; the
// progress and its fallbacks have their unit tests (src/lib/ui/buy-bar.test.ts).
import type { Locator, Page } from '@playwright/test';
import { cartDrawer, expectCartOpen } from './support/cart';
import {
  cartCopy,
  ownWhatsAppPhone,
  productPageCopy,
  productWithFlavours,
  storePhone,
} from './support/content';
import { expect, test } from './support/fixtures';

const PRODUCT_URL = `/producto/${productWithFlavours().handle}/`;

const bar = (page: Page): Locator => page.locator('[data-product-bar]');
const addButton = (page: Page): Locator =>
  bar(page).getByRole('button', { name: productPageCopy().addToCart });
const whatsappLink = (page: Page): Locator =>
  bar(page).getByRole('link', {
    name: productPageCopy().orderWhatsapp,
    exact: true,
  });

/** How far the change between the two layouts has gone: 0 is the labeled bar, 1 the compact row. */
const progress = (page: Page): Promise<number> =>
  page
    .locator('[data-product-order]')
    .evaluate((root) => Number(root.style.getPropertyValue('--bar-p')));

/** Scrolls so that the compact row's place in the page ends `gap` px above the bottom edge of the screen. */
const scrollToGap = (page: Page, gap: number): Promise<void> =>
  page.evaluate((wanted) => {
    const land = document.querySelector('[data-bar-land]') as Element;
    const at = land.getBoundingClientRect().bottom + window.scrollY;
    window.scrollTo(0, at - window.innerHeight + wanted);
  }, gap);

/** The bottom edge of the WhatsApp button and the height of the screen. */
const buttonBottom = (
  page: Page,
): Promise<{ button: number; screen: number }> =>
  whatsappLink(page).evaluate((link) => ({
    button: link.getBoundingClientRect().bottom,
    screen: window.innerHeight,
  }));

test.describe('the compact buy bar on a phone @mobile', () => {
  test('is partly changed above the edge and the compact row once stuck, and moves nothing below', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect.poll(() => progress(page)).toBe(1);
    const height = (): Promise<number> =>
      page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();

    await scrollToGap(page, 100);
    await expect.poll(() => progress(page)).toBeGreaterThan(0.3);
    await expect.poll(() => progress(page)).toBeLessThan(0.8);
    expect(await height()).toBe(before);

    await scrollToGap(page, 400);
    await expect.poll(() => progress(page)).toBe(0);
    expect(await height()).toBe(before);

    await scrollToGap(page, -20);
    await expect.poll(() => progress(page)).toBe(1);
  });

  test('keeps the buttons on screen on a jump back up, before the bar has moved', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await scrollToGap(page, 400);
    await expect.poll(() => progress(page)).toBe(0);
    // Read in the same task as the jump, so the script has not heard of it yet.
    const jumped = await bar(page).evaluate((element) => {
      window.scrollTo(0, 0);
      const link = element.querySelector('[data-order-whatsapp] a') as Element;
      return {
        button: link.getBoundingClientRect().bottom,
        screen: window.innerHeight,
      };
    });
    expect(jumped.button).toBeLessThanOrEqual(jumped.screen);
    await expect.poll(() => progress(page)).toBe(1);
    const after = await buttonBottom(page);
    expect(after.button).toBeLessThanOrEqual(after.screen);
  });

  test('both buttons work: add to the cart and open the chat', async ({
    page,
    traffic,
  }) => {
    await page.goto(PRODUCT_URL);
    await addButton(page).click();
    await expectCartOpen(page);
    await cartDrawer(page)
      .getByRole('button', { name: cartCopy().ariaClose })
      .click();

    // The fixture records the request and never sends it.
    await whatsappLink(page).click();
    await expect.poll(() => traffic.whatsapp).toHaveLength(1);
    const link = new URL(traffic.whatsapp[0] ?? '');
    expect(link.host).toBe('wa.me');
    expect(link.pathname).toBe(`/${ownWhatsAppPhone() || storePhone()}`);
  });
});
