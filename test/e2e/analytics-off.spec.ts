// The default build measures nothing. Three independent checks, so each can fail alone: across a whole cart flow
// (a product page, the cart, the order) no request goes to Google, Meta or TikTok analytics, every request the page
// makes stays on the store's origin (the WhatsApp order link aside), and the page carries no marker of the
// analytics layer.
import { addProduct, cartDrawer } from './support/cart';
import { cartCopy, productWithFlavours } from './support/content';
import { WHATSAPP_HOSTS, expect, test } from './support/fixtures';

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

test('on the default build every request stays on the store origin, except the WhatsApp order link', async ({
  page,
  traffic,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? '').origin;
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  const product = productWithFlavours();
  const variant = product.variants[1];
  if (!variant) throw new Error('The product has no second flavour');

  await page.goto('/');
  await addProduct(page, product, variant, 1);
  await cartDrawer(page)
    .getByRole('button', { name: cartCopy().checkoutLabel })
    .click();
  await expect.poll(() => traffic.whatsapp).toHaveLength(1);

  const elsewhere = requested
    .filter((url) => url.startsWith('http'))
    .map((url) => new URL(url))
    .filter((url) => url.origin !== origin)
    .map((url) => url.host)
    .filter((host) => !WHATSAPP_HOSTS.includes(host));
  expect(elsewhere).toEqual([]);
});

test('the page carries no analytics marker', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).not.toHaveAttribute('data-analytics');
});
