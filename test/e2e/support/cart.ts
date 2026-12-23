// Steps that several cart specs share: put a product in the cart from its page, and find the cart drawer.
import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures';
import {
  cartCopy,
  headerCopy,
  type Product,
  productPageCopy,
  type Variant,
} from './content';

/** The cart drawer, found by its role and name. */
export const cartDrawer = (page: Page): Locator =>
  page.getByRole('dialog', { name: cartCopy().ariaDrawer });

/** The header button that opens the cart. */
export const cartButton = (page: Page): Locator =>
  page.getByRole('button', { name: headerCopy().aria.cart });

/** The "Vaciar" button of the drawer, found by role: only while it is displayed. */
export const clearButton = (page: Page): Locator =>
  cartDrawer(page).getByRole('button', { name: cartCopy().ariaClear });

/** The same button as an element, displayed or not (a role query skips an element that is not displayed). */
export const clearButtonElement = (page: Page): Locator =>
  cartDrawer(page).locator('#cart-clear');

/**
 * Opens the product's page, picks the flavour, raises the quantity by `more`, adds it to the cart and waits for
 * the drawer to open. Leaves the drawer open.
 */
export async function addProduct(
  page: Page,
  product: Product,
  variant: Variant,
  more: number,
): Promise<void> {
  const copy = productPageCopy();
  await page.goto(`/producto/${product.handle}/`);
  const chip = page.getByRole('button', { name: variant.title, exact: true });
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  // On a phone the quantity picker shows only where the buy bar is in its own place in the page.
  if (more > 0)
    await page
      .locator('[data-product-bar] + *')
      .evaluate((after) =>
        after.scrollIntoView({ block: 'center', behavior: 'instant' }),
      );
  for (let i = 0; i < more; i += 1)
    await page.getByRole('button', { name: copy.quantityIncrease }).click();
  // By its place, not its name: stuck with more than one, the button says how many it adds.
  await page.locator('[data-add-to-cart] button').click();
  await expectCartOpen(page);
}

/**
 * The drawer is open: it slid into the screen and focus is on its close button. A closed drawer is
 * off-screen and inert, and an inert element cannot hold focus.
 */
export async function expectCartOpen(page: Page): Promise<void> {
  await expect(cartDrawer(page)).toBeInViewport();
  await expect(
    cartDrawer(page).getByRole('button', { name: cartCopy().ariaClose }),
  ).toBeFocused();
}
