// A product in the cart links to its page, which opens with the line's flavor. On that product's own page the
// link only closes the cart and picks the flavor, with no new page load.
import {
  addProduct,
  cartButton,
  cartDrawer,
  expectCartOpen,
} from './support/cart';
import {
  type Product,
  products,
  productWithFlavours,
  type Variant,
} from './support/content';
import { expect, test } from './support/fixtures';

/** Whey Protein in Oreo while the catalog sells it, else another product's second flavour. */
function flavour(): { product: Product; variant: Variant } {
  const product =
    products().find((p) => p.handle === 'whey-protein') ??
    productWithFlavours();
  const variant =
    product.variants.find((v) => v.title === 'Oreo' && v.available) ??
    product.variants[1];
  if (!variant) throw new Error('The product has no second flavour');
  return { product, variant };
}

test('the title of a cart line opens the product with its flavor chosen', async ({
  page,
}) => {
  const { product, variant } = flavour();
  await addProduct(page, product, variant, 0);
  await page.goto('/');
  await cartButton(page).click();
  await expectCartOpen(page);

  // One link by name: the photo's is hidden from the accessibility tree.
  await cartDrawer(page)
    .getByRole('link', { name: product.title, exact: true })
    .click();
  await expect(page).toHaveURL(
    `/producto/${product.handle}/?sabor=${variant.id}`,
  );
  await expect(
    page.getByRole('button', { name: variant.title, exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    new RegExp(`/producto/${product.handle}/$`),
  );
});

test("on the product's own page the link closes the cart and picks the flavor", async ({
  page,
}) => {
  const { product, variant } = flavour();
  const other = product.variants.find(
    (v) => v.id !== variant.id && v.available,
  );
  if (!other) throw new Error('The product has no second flavour in stock');
  await addProduct(page, product, variant, 0);
  await page.goto(`/producto/${product.handle}/`);
  await page.getByRole('button', { name: other.title, exact: true }).click();
  // A new page load would lose this mark.
  await page.evaluate(() => document.body.setAttribute('data-same-page', ''));
  await cartButton(page).click();
  await expectCartOpen(page);

  await cartDrawer(page)
    .getByRole('link', { name: product.title, exact: true })
    .click();
  await expect(cartDrawer(page)).not.toBeInViewport();
  await expect(
    page.getByRole('button', { name: variant.title, exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('body[data-same-page]')).toHaveCount(1);
  await expect(page).toHaveURL(`/producto/${product.handle}/`);
});
