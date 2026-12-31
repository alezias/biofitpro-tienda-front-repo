// A saved cart is brought up to date when the drawer opens: a new price replaces the old one and reaches
// the order message, a sold-out flavor leaves the cart, and a cart that already matches shows no note.
// Nothing is ever sent: the fixtures abort every request to WhatsApp and record its address.
import type { Page } from '@playwright/test';
import { CART_KEY } from '../../src/lib/store-names';
import {
  addProduct,
  cartButton,
  cartDrawer,
  expectCartOpen,
} from './support/cart';
import {
  cartCopy,
  fill,
  money,
  type Product,
  productWithFlavours,
  type Variant,
} from './support/content';
import { expect, test } from './support/fixtures';

/** A product with two flavours and its second one. */
function flavour(): { product: Product; variant: Variant } {
  const product = productWithFlavours();
  const variant = product.variants[1];
  if (!variant) throw new Error('The product has no second flavour');
  return { product, variant };
}

/** Saves one cart line of the flavour at this price, as an earlier visit would have, and opens the cart. */
async function openStoredCart(
  page: Page,
  { product, variant }: ReturnType<typeof flavour>,
  amount: number,
): Promise<void> {
  await page.goto('/');
  await page.evaluate(
    ({ key, line }) => localStorage.setItem(key, JSON.stringify([line])),
    {
      key: CART_KEY,
      line: {
        variantId: variant.id,
        sku: variant.sku,
        productHandle: product.handle,
        title: product.title,
        variantTitle: variant.title,
        price: { amount, currency: 'USD' },
        quantity: 2,
      },
    },
  );
  await page.reload();
  await cartButton(page).click();
  await expectCartOpen(page);
}

const named = ({ product, variant }: ReturnType<typeof flavour>): string =>
  `${product.title} (${variant.title})`;

test('a stored old price is replaced, noted and sent in the order', async ({
  page,
  traffic,
}) => {
  const cart = cartCopy();
  const chosen = flavour();
  const { amount } = chosen.variant.price;
  await openStoredCart(page, chosen, amount - 1);

  const drawer = cartDrawer(page);
  await expect(drawer.locator('#cart-notice')).toHaveText(
    fill(cart.priceChanged, { title: named(chosen), price: money(amount) }),
  );
  await expect(drawer.locator('#cart-total')).toHaveText(money(amount * 2));

  await drawer.getByRole('button', { name: cart.checkoutLabel }).click();
  await expect.poll(() => traffic.whatsapp).toHaveLength(1);
  const message = new URL(traffic.whatsapp[0] ?? '').searchParams.get('text');
  expect(message).toContain(money(amount * 2));
  expect(message).not.toContain(money((amount - 1) * 2));
  await expect(drawer.locator('#cart-notice')).toBeHidden();
});

test('a sold-out flavor that was the only line leaves an empty cart with a note', async ({
  page,
}) => {
  const cart = cartCopy();
  const chosen = flavour();
  // The catalog may have nothing sold out, so the built price list is served with this flavor marked so.
  await page.route('**/cart-prices.json', async (route) => {
    const response = await route.fetch();
    const list = (await response.json()) as {
      variants: Record<string, { available: boolean }>;
    };
    const entry = list.variants[chosen.variant.id];
    if (!entry) throw new Error('The price list lacks the flavor');
    entry.available = false;
    await route.fulfill({ response, json: list });
  });
  await openStoredCart(page, chosen, chosen.variant.price.amount);

  const drawer = cartDrawer(page);
  await expect(drawer.locator('#cart-notice')).toHaveText(
    fill(cart.itemRemoved, { title: named(chosen) }),
  );
  await expect(
    drawer.getByText(cart.emptyLine1, { exact: true }),
  ).toBeVisible();
  await expect(drawer.locator('#cart-sent')).toBeHidden();
});

test('a cart that matches the catalog shows no note', async ({ page }) => {
  const chosen = flavour();
  const answered = page.waitForResponse('**/cart-prices.json');
  await addProduct(page, chosen.product, chosen.variant, 0);
  await (await answered).finished();

  const drawer = cartDrawer(page);
  await expect(drawer.locator('#cart-total')).toHaveText(
    money(chosen.variant.price.amount),
  );
  await expect(drawer.locator('#cart-notice')).toBeHidden();
});
