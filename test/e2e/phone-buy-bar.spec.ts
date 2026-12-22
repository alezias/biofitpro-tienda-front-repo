// The product page's compact buy bar on a phone: the labeled bar anywhere above the bottom edge of the screen and
// one row once it sticks there. Only what a real browser shows is checked here; the choice of state has its unit
// tests (src/lib/ui/buy-bar.test.ts).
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

const state = (page: Page): Promise<string | null> =>
  bar(page).getAttribute('data-bar-state');

/** Scrolls so that the bar's place in the page ends `gap` px above the bottom edge of the screen. */
const scrollToGap = (page: Page, gap: number): Promise<void> =>
  page.evaluate((wanted) => {
    const land = document.querySelector('[data-bar-land]') as Element;
    const at = land.getBoundingClientRect().top + window.scrollY;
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
  test('is the labeled bar above the edge and the compact row once stuck, and moves nothing below', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect.poll(() => state(page)).toBe('stuck');
    const height = (): Promise<number> =>
      page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    const width = async (): Promise<number> =>
      (await whatsappLink(page).boundingBox())?.width ?? 0;

    await scrollToGap(page, 60);
    await expect.poll(() => state(page)).toBe('settled');
    await expect.poll(width).toBeGreaterThan(300);
    expect(await height()).toBe(before);

    await scrollToGap(page, -20);
    await expect.poll(() => state(page)).toBe('stuck');
    expect(await height()).toBe(before);
    // Stuck, the button is clipped to a circle: a tap to its left is not a tap on it.
    const hit = await whatsappLink(page).evaluate(async (link) => {
      await Promise.all(document.getAnimations().map((a) => a.finished));
      const box = link.getBoundingClientRect();
      const y = box.top + box.height / 2;
      return {
        left: link.contains(document.elementFromPoint(box.left + 10, y)),
        right: link.contains(document.elementFromPoint(box.right - 24, y)),
      };
    });
    expect(hit).toEqual({ left: false, right: true });
    // The frosted background covers the row only: it does not hang below the bar.
    const backdrop = bar(page).locator('[data-bar-backdrop]');
    await expect(backdrop).toHaveCSS('clip-path', 'inset(0px 0px 54px)');
  });

  test('keeps the buttons on screen on a jump back up, before the bar has changed', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await scrollToGap(page, 400);
    await expect.poll(() => state(page)).toBe('settled');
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
    await expect.poll(() => state(page)).toBe('stuck');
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
