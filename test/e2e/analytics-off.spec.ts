// The default build measures nothing. Two independent checks, so either can fail alone: across a whole cart flow
// (a product page, the cart, the order) no request goes to Google, Meta or TikTok analytics, and the page carries
// no marker of the analytics layer.
import { addProduct, cartDrawer } from './support/cart';
import { cartCopy, productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

/** The hosts the analytics and ad services use, with their subdomains. */
const ANALYTICS_HOSTS = [
  'google-analytics.com',
  'googletagmanager.com',
  'doubleclick.net',
  'facebook.com',
  'facebook.net',
  'tiktok.com',
  'tiktokv.com',
  'byteoversea.com',
];

const isAnalyticsHost = (host: string): boolean =>
  ANALYTICS_HOSTS.some((name) => host === name || host.endsWith(`.${name}`));

test('a full cart flow sends nothing to Google, Meta or TikTok', async ({
  page,
  traffic,
}) => {
  const product = productWithFlavours();
  const variant = product.variants[1];
  if (!variant) throw new Error('The product has no second flavour');

  await page.goto('/');
  await addProduct(page, product, variant, 1);
  await cartDrawer(page)
    .getByRole('button', { name: cartCopy().checkoutLabel })
    .click();
  await expect.poll(() => traffic.whatsapp).toHaveLength(1);
  await expect(
    cartDrawer(page).getByRole('heading', { name: cartCopy().sentTitle }),
  ).toBeFocused();

  expect(traffic.outside.filter(isAnalyticsHost)).toEqual([]);
});

test('the page carries no analytics marker', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).not.toHaveAttribute('data-analytics');
});
