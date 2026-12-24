// Opening the cart, the menu or the question before an order stops the page's scroll and takes its scrollbar away.
// The page behind must not move. Playwright hides scrollbars by default, so this file asks for real ones.
import type { Page } from '@playwright/test';
import { addProduct, cartButton, expectCartOpen } from './support/cart';
import { products, productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

interface PageLayout {
  left: number;
  right: number;
  scrollbar: number;
}

/** The edges of the page's content, and the room the scrollbar takes. */
const layout = (page: Page): Promise<PageLayout> =>
  page.evaluate(() => {
    const box = document
      .querySelector('footer .page-container')
      ?.getBoundingClientRect();
    return {
      left: box?.left ?? Number.NaN,
      right: box?.right ?? Number.NaN,
      scrollbar: window.innerWidth - document.documentElement.clientWidth,
    };
  });

/** Runs `open` and checks that the scrollbar went away and the content stayed. */
async function expectNoShift(
  page: Page,
  open: () => Promise<void>,
): Promise<void> {
  const before = await layout(page);
  expect(before.scrollbar).toBeGreaterThan(0);
  await open();
  const after = await layout(page);
  expect(after.scrollbar).toBe(0);
  expect(after.left).toBeCloseTo(before.left, 1);
  expect(after.right).toBeCloseTo(before.right, 1);
}

test('opening the cart does not move the page, and the cart reaches the edge of the window', async ({
  page,
}) => {
  await page.goto('/');
  await expectNoShift(page, async () => {
    await cartButton(page).click();
    await expectCartOpen(page);
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.innerWidth -
          (document.getElementById('cart-drawer')?.getBoundingClientRect()
            .right ?? 0),
      ),
    )
    .toBe(0);
});

test('opening the question before an order does not move the page', async ({
  page,
}) => {
  const inCart = productWithFlavours();
  const variant = inCart.variants[0];
  const other = products().find(
    (product) =>
      product.handle !== inCart.handle &&
      product.variants.some((v) => v.available),
  );
  if (!variant || !other) throw new Error('Two products are needed');
  await addProduct(page, inCart, variant, 0);
  await page.goto(`/producto/${other.handle}/`);
  await expectNoShift(page, async () => {
    await page.locator('[data-order-whatsapp] a').click();
    await expect(page.locator('[data-order-ask]')).toHaveAttribute('open', '');
  });
});

test.describe('in a narrow window', () => {
  test.use({ viewport: { width: 700, height: 800 } });

  test('opening the menu does not move the page', async ({ page }) => {
    await page.goto('/');
    await expectNoShift(page, async () => {
      await page.locator('#nav-button').click();
      await expect(page.locator('#nav-drawer')).not.toHaveAttribute('inert');
    });
  });
});
