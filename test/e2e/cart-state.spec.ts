// The cart keeps its lines across a page change and a reload, and "Vaciar" shows only when there is something
// to clear. Visibility is what the browser computes (a hidden element has no box), never a class name.
import {
  addProduct,
  cartButton,
  cartDrawer,
  clearButton,
  clearButtonElement,
  expectCartOpen,
} from './support/cart';
import { cartCopy, headerCopy, productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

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
  await cartDrawer(page).getByRole('button', { name: cart.ariaClose }).click();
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
