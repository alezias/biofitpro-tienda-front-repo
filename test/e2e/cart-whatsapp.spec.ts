// A cart becomes a WhatsApp order: the line and totals in the drawer, the wa.me link the order button builds,
// the sent summary and the past-orders row. Nothing is ever sent: the fixtures abort every request to WhatsApp
// and record its address.
import {
  addProduct,
  cartButton,
  cartDrawer,
  expectCartOpen,
} from './support/cart';
import {
  cartCopy,
  fill,
  joinMessage,
  money,
  ownWhatsAppPhone,
  productWithFlavours,
  storePhone,
  storeValues,
  whatsapp,
} from './support/content';
import { expect, test } from './support/fixtures';
import { BAR_STYLES } from './support/sites';

// The order reference and the time shown on a past order come from the clock, so the clock is fixed.
const ORDER_TIME = '2026-03-04T10:42:00-05:00';
const QUANTITY = 2;

for (const { style, origin } of BAR_STYLES)
  test.describe(`with the ${style} buy bar`, () => {
    test.use({ baseURL: origin });

    test('the cart becomes a WhatsApp order, a sent summary and a past order', async ({
      page,
      traffic,
    }) => {
      const cart = cartCopy();
      const settings = whatsapp();
      const { name, threshold } = storeValues();
      const product = productWithFlavours();
      const variant = product.variants[1];
      if (!variant) throw new Error('The product has no second flavour');
      const total = variant.price.amount * QUANTITY;
      await page.clock.setFixedTime(ORDER_TIME);

      await addProduct(page, product, variant, QUANTITY - 1);

      // The drawer shows the line and the totals.
      const drawer = cartDrawer(page);
      const line = drawer.locator(`[data-line="${variant.id}"]`);
      await expect(line).toContainText(product.title);
      await expect(line).toContainText(variant.title);
      await expect(line).toContainText(money(total));
      await expect(drawer.locator('#cart-total')).toHaveText(money(total));

      // The order button builds the wa.me link and hands the order over.
      await drawer.getByRole('button', { name: cart.checkoutLabel }).click();
      await expect.poll(() => traffic.whatsapp).toHaveLength(1);
      const link = new URL(traffic.whatsapp[0] ?? '');
      expect(link.protocol).toBe('https:');
      expect(link.host).toBe('wa.me');
      // The number is the WhatsApp settings' own one, else the store's phone, read here straight from the YAML.
      expect(link.pathname).toBe(`/${ownWhatsAppPhone() || storePhone()}`);
      const message = link.searchParams.get('text') ?? '';
      const ref = /BF-0304-[A-Z2-9]{4}/.exec(message)?.[0] ?? '';
      expect(ref).not.toBe('');
      const item = fill(settings.lineTemplate, {
        qty: QUANTITY,
        title: product.title,
        variant: variant.title,
        lineTotal: money(total),
        sku: variant.sku,
      });
      const shipping =
        total >= threshold
          ? fill(settings.shippingFreeNote, { threshold: money(threshold) })
          : settings.shippingPendingNote;
      expect(message).toBe(
        joinMessage([
          fill(settings.header, { store: name }),
          fill(settings.orderRefTemplate, { ref }),
          item,
          shipping,
          fill(settings.totalTemplate, { total: money(total) }),
          settings.footer,
        ]),
      );

      // The sent summary takes the place of the lines, with focus on its title.
      await expect(
        drawer.getByRole('heading', { name: cart.sentTitle }),
      ).toBeFocused();
      await expect(drawer.locator('#cart-sent-ref')).toHaveText(ref);
      await expect(drawer.locator('#cart-sent-lines')).toHaveText(
        `${QUANTITY} × ${product.title} (${variant.title})`,
      );
      await expect(drawer.locator('#cart-sent-total')).toHaveText(money(total));
      await expect(
        drawer.getByRole('button', { name: cart.sentRestoreLabel }),
      ).toBeVisible();

      // Closed and opened again, the order is a row of the past orders: it asks about the order, not a new one.
      await drawer.getByRole('button', { name: cart.ariaClose }).click();
      await cartButton(page).click();
      await expectCartOpen(page);
      const row = drawer.locator(`[data-order="${ref}"]`);
      // The history is one collapsed row until it is opened.
      const history = drawer.getByRole('button', {
        name: fill(cart.ordersHeading, { count: 1 }),
      });
      await expect(history).toHaveAttribute('aria-expanded', 'false');
      await expect(row).toBeHidden();
      await history.click();
      await expect(history).toHaveAttribute('aria-expanded', 'true');
      await expect(row).toContainText('10:42');
      await row
        .getByRole('button', { name: fill(cart.ariaOrderStatus, { ref }) })
        .click();
      await expect.poll(() => traffic.whatsapp).toHaveLength(2);
      const status = new URL(traffic.whatsapp[1] ?? '');
      expect(status.host).toBe('wa.me');
      expect(status.pathname).toBe(`/${ownWhatsAppPhone() || storePhone()}`);
      const question = joinMessage([
        fill(settings.orderStatusTemplate, {
          store: name,
          ref,
          date: '04/03',
          time: '10:42',
        }),
      ]);
      const detail = joinMessage([
        settings.orderStatusDetailHeading,
        item,
        fill(settings.totalTemplate, { total: money(total) }),
        settings.footer,
      ]);
      const gap =
        settings.orderStatusDetailHeading.trim() === '' ? '\n' : '\n\n';
      expect(status.searchParams.get('text')).toBe(
        `${question}${gap}${detail}`,
      );
    });
  });
