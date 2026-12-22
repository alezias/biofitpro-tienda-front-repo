// The product page's compact buy bar on a phone: one row stuck to the bottom of the screen that grows into the
// labeled bar as the page reaches its place, and shrinks again on the way back. Only the base behaviour is checked
// here; the script's states and timings have their unit tests (src/lib/ui/buy-bar.test.ts).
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
import { settledBox } from './support/layout';

const PRODUCT_URL = `/producto/${productWithFlavours().handle}/`;

const bar = (page: Page): Locator => page.locator('[data-product-bar]');
const addButton = (page: Page): Locator =>
  bar(page).getByRole('button', { name: productPageCopy().addToCart });
const whatsappLink = (page: Page): Locator =>
  bar(page).getByRole('link', {
    name: productPageCopy().orderWhatsapp,
    exact: true,
  });

interface Switch {
  y: number;
  /** The bottom edge of the WhatsApp button, on the screen. */
  buttonBottom: number;
  /** Where the labeled bar ends in its own place in the page, on the screen. */
  placeBottom: number;
  screen: number;
}

/**
 * Scrolls from `from` towards `to` a few pixels at a time until the bar has the state, and reads where things are at
 * that moment.
 */
function scrollUntil(
  page: Page,
  from: number,
  to: number,
  state: string,
): Promise<Switch> {
  return page.evaluate(
    async ([start, end, wanted]) => {
      const bar = document.querySelector('[data-product-bar]') as HTMLElement;
      const link = bar.querySelector('[data-order-whatsapp] a') as Element;
      const strip = document.querySelector('[data-bar-strip]') as Element;
      const frame = (): Promise<number> =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const step = Math.sign(Number(end) - Number(start)) * 4;
      for (let y = Number(start); (Number(end) - y) * step >= 0; y += step) {
        window.scrollTo(0, y);
        await frame();
        await frame();
        if (bar.dataset.barState === wanted)
          return {
            y: window.scrollY,
            buttonBottom: link.getBoundingClientRect().bottom,
            placeBottom: strip.getBoundingClientRect().bottom,
            screen: window.innerHeight,
          };
      }
      throw new Error(`the bar never reached the ${wanted} state`);
    },
    [from, to, state] as const,
  );
}

test.describe('the compact buy bar on a phone @mobile', () => {
  // The switch is instant and the page's reveals show at once, so positions are read where they will stay.
  test.use({ reducedMotion: 'reduce' });

  test('is one row stuck to the bottom of the screen, with a round WhatsApp button that keeps its name', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    const box = await settledBox(bar(page));
    const add = await settledBox(addButton(page));
    const round = await settledBox(whatsappLink(page));
    expect(box.y + box.height).toBeCloseTo(page.viewportSize()?.height ?? 0, 0);
    expect(round.width).toBeCloseTo(48, 0);
    expect(Math.abs(round.y - add.y)).toBeLessThanOrEqual(2);
    expect(await whatsappLink(page).innerText()).toBe('');
  });

  test('switches both ways while the WhatsApp button is on screen, and moves nothing below', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    const height = (): Promise<number> =>
      page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    const end = before - (page.viewportSize()?.height ?? 0);

    const down = await scrollUntil(page, 0, end, 'settled');
    expect(down.buttonBottom).toBeLessThanOrEqual(down.screen);
    expect(await height()).toBe(before);

    // Back up, from where the whole labeled bar is in its place: the row returns before that place reaches the
    // edge of the screen.
    const up = await scrollUntil(page, down.y + 200, 0, 'stuck');
    expect(up.placeBottom).toBeLessThan(up.screen);
  });

  test('keeps the labeled buttons on screen on a jump back up, before the bar has heard of it', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    const down = await scrollUntil(page, 0, 2000, 'settled');
    await scrollUntil(page, down.y, down.y + 200, 'settled');
    // Read in the same task as the jump, so no observer has reported yet.
    const jumped = await bar(page).evaluate((element) => {
      window.scrollTo(0, 0);
      const link = element.querySelector('[data-order-whatsapp] a') as Element;
      return {
        state: (element as HTMLElement).dataset.barState,
        buttonBottom: link.getBoundingClientRect().bottom,
        screen: window.innerHeight,
      };
    });
    expect(jumped.state).toBe('settled');
    expect(jumped.buttonBottom).toBeLessThanOrEqual(jumped.screen);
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
