// The cart keeps its lines across a page change and a reload, and "Vaciar" shows only when there is something
// to clear. An empty cart shows the empty state, and the order history is one collapsed row. Visibility is what
// the browser computes (a hidden element has no box), never a class name.
import type { Page } from '@playwright/test';
import {
  addProduct,
  cartButton,
  cartDrawer,
  clearButton,
  clearButtonElement,
  expectCartOpen,
} from './support/cart';
import {
  cartCopy,
  categories,
  fill,
  headerCopy,
  productPageCopy,
  productWithFlavours,
  storeValues,
} from './support/content';
import { expect, test } from './support/fixtures';
import { BAR_STYLES } from './support/sites';

/** The parts that belong to a cart with lines: the free-shipping bar, the totals and the send button. */
const linePartIds = ['cart-shipping', 'cart-totals', 'cart-checkout'];

/** Saves one sent order in the browser's storage, as a real send does, and reloads so the page reads it. */
async function seedPastOrder(page: Page, ref: string): Promise<void> {
  await page.evaluate((orderRef) => {
    const order = {
      ref: orderRef,
      createdAt: Date.now(),
      lines: [
        {
          variantId: 'v1',
          productHandle: 'p',
          title: 'Producto',
          variantTitle: 'Default Title',
          price: { amount: 10, currency: 'USD' },
          quantity: 1,
        },
      ],
    };
    localStorage.setItem('biofitpro-orders', JSON.stringify([order]));
  }, ref);
  await page.reload();
}

test('"Vaciar" is not displayed with an empty cart', async ({ page }) => {
  await page.goto('/');
  await cartButton(page).click();
  await expectCartOpen(page);
  await expect(cartDrawer(page).getByText(cartCopy().emptyLine1)).toBeVisible();
  // The button is in the markup, so "hidden" is not "missing": the browser must compute it as not displayed.
  await expect(clearButtonElement(page)).toHaveCount(1);
  await expect(clearButtonElement(page)).toBeHidden();
  await expect(clearButtonElement(page)).toHaveCSS('display', 'none');
});

test('an empty cart shows the empty state instead of the bar, the totals and the send button', async ({
  page,
}) => {
  const cart = cartCopy();
  const drawer = cartDrawer(page);
  await page.goto('/');
  await cartButton(page).click();
  await expectCartOpen(page);

  await expect(
    drawer.getByText(cart.emptyLine1, { exact: true }),
  ).toBeVisible();
  await expect(
    drawer.getByText(
      fill(cart.emptyLine2, { threshold: `$${storeValues().threshold}` }),
      { exact: true },
    ),
  ).toBeVisible();
  for (const id of linePartIds)
    await expect(drawer.locator(`#${id}`)).toBeHidden();
  await expect(
    drawer.getByRole('button', { name: cart.continueLabel }),
  ).toBeHidden();

  // The primary button goes to the shop, and four category chips follow the catalog order.
  const shop = drawer.getByRole('link', { name: cart.emptyButtonLabel });
  await expect(shop).toBeVisible();
  await expect(shop).toHaveAttribute('href', '/tienda/');
  const chips = drawer.locator('#cart-empty ul a');
  await expect(chips).toHaveText(
    categories()
      .slice(0, 4)
      .map((category) => category.title),
  );
  // No past order, so no history row either.
  await expect(drawer.locator('#cart-orders')).toBeHidden();
});

test('on a short screen the empty state keeps its button at full height and scrolls', async ({
  page,
}) => {
  const drawer = cartDrawer(page);
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/');
  await cartButton(page).click();
  await expectCartOpen(page);
  const shop = drawer.getByRole('link', { name: cartCopy().emptyButtonLabel });
  await shop.scrollIntoViewIfNeeded();
  const box = await shop.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
});

for (const { style, origin } of BAR_STYLES)
  test.describe(`with the ${style} buy bar`, () => {
    test.use({ baseURL: origin });

    test('the empty state switches with the lines, with no reload', async ({
      page,
    }) => {
      const cart = cartCopy();
      const drawer = cartDrawer(page);
      const product = productWithFlavours();
      const variant = product.variants[0];
      if (!variant) throw new Error('The product has no variant');

      await addProduct(page, product, variant, 0);
      await expect(drawer.locator('#cart-empty')).toBeHidden();
      for (const id of linePartIds)
        await expect(drawer.locator(`#${id}`)).toBeVisible();
      await expect(clearButton(page)).toBeVisible();

      // The last line goes: the empty state shows on the same page load.
      const marker = await page.evaluate(() => {
        const mark = String(Math.random());
        (window as unknown as { loadMark: string }).loadMark = mark;
        return mark;
      });
      await drawer
        .getByRole('button', {
          name: fill(cart.ariaRemove, { title: product.title }),
        })
        .click();
      await expect(drawer.locator('#cart-empty')).toBeVisible();
      for (const id of linePartIds)
        await expect(drawer.locator(`#${id}`)).toBeHidden();
      await expect(clearButtonElement(page)).toBeHidden();

      // A line is added again from the page behind the drawer: the lines come back.
      await drawer.getByRole('button', { name: cart.ariaClose }).click();
      await page
        .getByRole('button', { name: productPageCopy().addToCart })
        .click();
      await expectCartOpen(page);
      await expect(drawer.locator('#cart-empty')).toBeHidden();
      for (const id of linePartIds)
        await expect(drawer.locator(`#${id}`)).toBeVisible();
      expect(
        await page.evaluate(
          () => (window as unknown as { loadMark?: string }).loadMark,
        ),
      ).toBe(marker);
    });
  });

test('the order history is one collapsed row that opens, and stays in the empty state', async ({
  page,
}) => {
  const cart = cartCopy();
  const drawer = cartDrawer(page);
  await page.goto('/');
  await seedPastOrder(page, 'BF-0101-TEST');
  await cartButton(page).click();
  await expectCartOpen(page);

  // The empty state keeps the history, collapsed.
  await expect(drawer.locator('#cart-empty')).toBeVisible();
  const history = drawer.getByRole('button', {
    name: fill(cart.ordersHeading, { count: 1 }),
  });
  await expect(history).toBeVisible();
  await expect(history).toHaveAttribute('aria-expanded', 'false');
  await expect(drawer.locator('[data-order]')).toBeHidden();

  await history.click();
  await expect(history).toHaveAttribute('aria-expanded', 'true');
  await expect(drawer.locator('[data-order="BF-0101-TEST"]')).toBeVisible();
  await history.click();
  await expect(history).toHaveAttribute('aria-expanded', 'false');
  await expect(drawer.locator('[data-order]')).toBeHidden();
});

for (const { style, origin } of BAR_STYLES)
  test.describe(`with the ${style} buy bar`, () => {
    test.use({ baseURL: origin });

    test('the lines survive a page change and a reload, and "Vaciar" empties them', async ({
      page,
    }) => {
      const cart = cartCopy();
      const product = productWithFlavours();
      const variant = product.variants[0];
      if (!variant) throw new Error('The product has no variant');
      const line = cartDrawer(page).locator(`[data-line="${variant.id}"]`);

      await addProduct(page, product, variant, 0);
      await expect(clearButton(page)).toBeVisible();
      await expect(line).toContainText(product.title);
      await cartDrawer(page)
        .getByRole('button', { name: cart.ariaClose })
        .click();
      await expect(cartButton(page)).toHaveText('1');

      // Another page: the count and the line are still there.
      await page
        .getByRole('banner')
        .getByRole('link', { name: headerCopy().nav.contact })
        .click();
      await expect(page).toHaveURL(/\/contacto\/$/);
      await expect(cartButton(page)).toHaveText('1');
      await cartButton(page).click();
      await expectCartOpen(page);
      await expect(line).toContainText(product.title);

      // A reload: the same.
      await page.reload();
      await expect(cartButton(page)).toHaveText('1');
      await cartButton(page).click();
      await expectCartOpen(page);
      await expect(line).toContainText(product.title);
      await expect(clearButton(page)).toBeVisible();

      // "Vaciar" empties the cart, hides itself and moves focus to the close button.
      await clearButton(page).click();
      await expect(cartDrawer(page).getByText(cart.emptyLine1)).toBeVisible();
      await expect(clearButtonElement(page)).toBeHidden();
      await expect(
        cartDrawer(page).getByRole('button', { name: cart.ariaClose }),
      ).toBeFocused();
      await expect(line).toHaveCount(0);
    });
  });
