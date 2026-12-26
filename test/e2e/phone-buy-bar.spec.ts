// The product page's compact buy bar on a phone: the labeled bar anywhere above the bottom edge of the screen and
// one row once it sticks there, and what its green button does when the cart already has products. Only what a real browser shows is checked here; the choice of state has its unit
// tests (src/lib/ui/buy-bar.test.ts).
import type { Locator, Page } from '@playwright/test';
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
  orderRefStart,
  ownWhatsAppPhone,
  productPageCopy,
  productWithFlavours,
  storePhone,
  whatsapp,
} from './support/content';
import { expect, test } from './support/fixtures';

const PRODUCT_URL = `/producto/${productWithFlavours().handle}/`;

const bar = (page: Page): Locator => page.locator('[data-product-bar]');
const addButton = (page: Page): Locator =>
  bar(page).getByRole('button', { name: productPageCopy().addToCart });
/** The green button, by its short name while stuck and its long one in its place. */
const whatsappLink = (page: Page): Locator => {
  const { orderWhatsapp, orderNow } = productPageCopy();
  return bar(page).getByRole('link', {
    name: new RegExp(`^(${orderWhatsapp}|${orderNow})$`),
  });
};

/** The choice of the question that orders this product alone. */
const orderAlone = (page: Page): Locator =>
  page
    .getByRole('dialog')
    .getByRole('link', { name: productPageCopy().orderWhatsapp });

const state = (page: Page): Promise<string | null> =>
  bar(page).getAttribute('data-bar-state');

/** Waits until nothing on the page is moving: a press during the bar's change can miss. */
const still = (page: Page): Promise<unknown> =>
  page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished)),
  );

/** Scrolls so that the bar's place in the page ends `gap` px above the bottom edge of the screen. */
const scrollToGap = (page: Page, gap: number): Promise<void> =>
  page.evaluate((wanted) => {
    const land = document.querySelector('[data-bar-land]') as Element;
    const at = land.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, at - window.innerHeight + wanted);
  }, gap);

/** The part of the bar a tap at this point of the screen lands on, or "page" when it goes past the bar. */
const tapTarget = (page: Page, x: number, y: number): Promise<string> =>
  page.evaluate(
    ([left, top]) => {
      const hit = document.elementFromPoint(left, top);
      if (hit?.closest('[data-add-to-cart]')) return 'add';
      if (hit?.closest('[data-order-whatsapp]')) return 'whatsapp';
      if (hit?.closest('[data-quantity]')) return 'quantity';
      return hit?.closest('[data-product-bar]') ? 'bar' : 'page';
    },
    [x, y] as const,
  );

/**
 * Presses two pixels inside the visible left edge of a button and lets go there. The button keeps its size under
 * the press, so the release still lands on it; the press shows on the part that is drawn inside it.
 */
async function tapLeftEdge(page: Page, button: Locator): Promise<void> {
  const at = await button.evaluate((element) => {
    const drawn = element.querySelector('[data-bar-fill]') as Element;
    const box = element.getBoundingClientRect();
    const left = Math.max(box.left, drawn.getBoundingClientRect().left);
    return { x: left + 2, y: box.top + box.height / 2 };
  });
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await expect(button).toHaveCSS('scale', 'none');
  await expect(button.locator('[data-bar-press]')).not.toHaveCSS(
    'scale',
    'none',
  );
  await page.mouse.up();
}

/** The bottom edge of the WhatsApp button and the height of the screen. */
const buttonBottom = (
  page: Page,
): Promise<{ button: number; screen: number }> =>
  whatsappLink(page).evaluate((link) => ({
    button: link.getBoundingClientRect().bottom,
    screen: window.innerHeight,
  }));

test.describe('the compact buy bar on a phone @mobile', () => {
  test('is the labeled bar above the edge and the compact row once stuck, and moves nothing below', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect.poll(() => state(page)).toBe('stuck');
    const height = (): Promise<number> =>
      page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    const width = async (): Promise<number> =>
      (await whatsappLink(page).boundingBox())?.width ?? 0;

    await scrollToGap(page, 60);
    await expect.poll(() => state(page)).toBe('settled');
    await expect.poll(width).toBeGreaterThan(300);
    expect(await height()).toBe(before);

    await scrollToGap(page, -20);
    await expect.poll(() => state(page)).toBe('stuck');
    expect(await height()).toBe(before);
    // Stuck, the button is short: a tap to its right is not a tap on it.
    const hit = await whatsappLink(page).evaluate(async (link) => {
      await Promise.all(document.getAnimations().map((a) => a.finished));
      const box = link.getBoundingClientRect();
      const y = box.top + box.height / 2;
      return {
        left: link.contains(document.elementFromPoint(box.left + 10, y)),
        right: link.contains(document.elementFromPoint(box.right - 24, y)),
      };
    });
    expect(hit).toEqual({ left: true, right: false });
  });

  test('keeps the buttons on screen on a jump back up, before the bar has changed', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await scrollToGap(page, 400);
    await expect.poll(() => state(page)).toBe('settled');
    // Read in the same task as the jump, so the script has not heard of it yet.
    const jumped = await bar(page).evaluate((element) => {
      window.scrollTo(0, 0);
      const link = element.querySelector('[data-order-whatsapp] a') as Element;
      return {
        button: link.getBoundingClientRect().bottom,
        screen: window.innerHeight,
      };
    });
    expect(jumped.button).toBeLessThanOrEqual(jumped.screen);
    await expect.poll(() => state(page)).toBe('stuck');
    const after = await buttonBottom(page);
    expect(after.button).toBeLessThanOrEqual(after.screen);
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
    const other = productWithFlavours().variants[1];
    if (!other) throw new Error('The product needs two flavours');
    await page.getByRole('button', { name: other.title, exact: true }).click();
    await still(page);

    // The fixture records the request and never sends it.
    await whatsappLink(page).click();
    await orderAlone(page).click();
    await expect.poll(() => traffic.whatsapp).toHaveLength(1);
    const link = new URL(traffic.whatsapp[0] ?? '');
    expect(link.host).toBe('wa.me');
    expect(link.pathname).toBe(`/${ownWhatsAppPhone() || storePhone()}`);
  });

  test('a tap beside the buttons of the stuck row does not reach the page behind it', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect.poll(() => state(page)).toBe('stuck');
    // The picker is gone from the stuck row.
    await expect(bar(page).locator('[data-quantity]')).toHaveAttribute(
      'inert',
      '',
    );
    await expect(bar(page).locator('[data-quantity]')).toHaveCSS(
      'opacity',
      '0',
    );
    const add = await addButton(page).boundingBox();
    const screen = page.viewportSize();
    if (!add || !screen) throw new Error('The add button is not drawn');
    const middle = add.y + add.height / 2;
    // The add button's color starts inside its box: the gap is beside what is drawn.
    const color = await bar(page)
      .locator('[data-add-to-cart] [data-bar-fill]')
      .first()
      .boundingBox();
    if (!color) throw new Error('The add button has no color');
    // Both stuck buttons are the same width.
    const green = await bar(page).locator('[data-bar-short]').boundingBox();
    if (!green) throw new Error('The short label is not drawn');
    expect(add.x + add.width - color.x).toBeCloseTo(green.width, 0);
    expect(await tapTarget(page, color.x + 3, middle)).toBe('add');
    expect({
      left: await tapTarget(page, 3, middle),
      between: await tapTarget(page, color.x - 3, middle),
      above: await tapTarget(page, screen.width / 2, add.y - 3),
      below: await tapTarget(page, screen.width / 2, screen.height - 2),
    }).toEqual({ left: 'bar', between: 'bar', above: 'bar', below: 'bar' });
    // The see-through part over the row still lets a tap reach what the visitor sees there.
    expect(await tapTarget(page, screen.width / 2, add.y - 20)).toBe('page');
  });

  test('before its script has run, a tap on the stuck WhatsApp button is not taken by the hidden picker', async ({
    page,
  }) => {
    await page.route('**/*.js', (route) => route.abort());
    await page.goto(PRODUCT_URL);
    // The script has not run: it has not taken the picker out of reach.
    await expect(bar(page).locator('[data-quantity]')).not.toHaveAttribute(
      'inert',
    );
    const label = await bar(page).locator('[data-bar-short]').boundingBox();
    if (!label) throw new Error('The short label is not drawn');
    const middle = label.y + label.height / 2;
    for (const share of [0.1, 0.5, 0.9])
      expect(await tapTarget(page, label.x + label.width * share, middle)).toBe(
        'whatsapp',
      );
  });

  test('with something else in the cart the green button asks first, and each choice does what it says', async ({
    page,
    traffic,
  }) => {
    // Many steps in one visit: a busy machine needs more than the usual limit.
    test.slow();
    const copy = productPageCopy();
    const [first, second] = productWithFlavours().variants;
    if (!first || !second) throw new Error('The product needs two flavours');
    await addProduct(page, productWithFlavours(), first, 0);
    const closeCart = (): Promise<void> =>
      cartDrawer(page)
        .getByRole('button', { name: cartCopy().ariaClose })
        .click();
    await closeCart();
    await page.getByRole('button', { name: second.title, exact: true }).click();
    await still(page);
    const panel = page.getByRole('dialog').filter({ hasText: copy.askCancel });
    const choice = (name: string): Locator =>
      panel.getByRole('button', { name, exact: true });

    await whatsappLink(page).click();
    await choice(copy.askCancel).click();
    await expect(panel).toBeHidden();
    await whatsappLink(page).click();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    await whatsappLink(page).click();
    await choice(copy.askAdd).click();
    await expectCartOpen(page);
    await expect(cartDrawer(page).locator('[data-line]')).toHaveCount(2);
    await closeCart();

    // Now in the cart with another flavour: it is only shown.
    await whatsappLink(page).click();
    await choice(copy.askViewCart).click();
    await expectCartOpen(page);
    await expect(cartDrawer(page).locator('[data-line]')).toHaveCount(2);
    await closeCart();
    expect(traffic.whatsapp).toHaveLength(0);

    // The fixture records the request and never sends it.
    await whatsappLink(page).click();
    await orderAlone(page).click();
    await expect.poll(() => traffic.whatsapp).toHaveLength(1);
    await expect(panel).toBeHidden();

    // Back from WhatsApp, the order is in the past orders and the cart is as it was.
    const message = new URL(traffic.whatsapp[0] ?? '').searchParams.get('text');
    const ref =
      new RegExp(`${orderRefStart()}\\d{4}-[A-Z2-9]{4}`).exec(
        message ?? '',
      )?.[0] ?? '';
    expect(ref).not.toBe('');
    // The page can come back from the browser's memory, which fires no load event.
    await page.goBack({ waitUntil: 'commit' });
    await cartButton(page).click();
    await expectCartOpen(page);
    await expect(cartDrawer(page).locator('[data-line]')).toHaveCount(2);
    await cartDrawer(page)
      .getByRole('button', {
        name: fill(cartCopy().ordersHeading, { count: 1 }),
      })
      .click();
    await expect(
      cartDrawer(page).locator(`[data-order="${ref}"]`),
    ).toBeVisible();
  });

  test('a tap where the buttons cross adds to the cart', async ({ page }) => {
    await page.goto(PRODUCT_URL);
    await scrollToGap(page, 60);
    await expect.poll(() => state(page)).toBe('settled');
    // The change is held half way, whatever its duration and curve.
    const overlap = await bar(page).evaluate(async (element) => {
      const root = element as HTMLElement;
      const moving = root.getAnimations({ subtree: true });
      await Promise.all(moving.map((animation) => animation.finished));
      root.style.setProperty('--buy-bar-ease', 'linear');
      root.dataset.barState = 'stuck';
      for (const animation of root.getAnimations({ subtree: true })) {
        animation.pause();
        const { duration } = animation.effect?.getComputedTiming() ?? {};
        animation.currentTime = Number(duration) / 2;
      }
      const box = (part: string): DOMRect =>
        (
          root.querySelector(`[${part}] [data-bar-fill]`) as Element
        ).getBoundingClientRect();
      const add = box('data-add-to-cart');
      const whatsapp = box('data-order-whatsapp');
      const left = Math.max(add.left, whatsapp.left);
      const right = Math.min(add.right, whatsapp.right);
      const top = Math.max(add.top, whatsapp.top);
      const bottom = Math.min(add.bottom, whatsapp.bottom);
      return {
        height: bottom - top,
        width: right - left,
        x: (left + right) / 2,
        y: (top + bottom) / 2,
      };
    });
    expect(Math.min(overlap.height, overlap.width)).toBeGreaterThan(0);
    expect(await tapTarget(page, overlap.x, overlap.y)).toBe('add');
  });

  test('the chosen flavour and quantity reach the cart and the chat', async ({
    page,
    traffic,
  }) => {
    const product = productWithFlavours();
    const variant = product.variants[1];
    if (!variant) throw new Error('The product has no second flavour');
    await addProduct(page, product, variant, 1);
    const line = cartDrawer(page).locator(`[data-line="${variant.id}"]`);
    await expect(line).toContainText(variant.title);
    await expect(line).toContainText(money(variant.price.amount * 2));
    await cartDrawer(page)
      .getByRole('button', { name: cartCopy().ariaClose })
      .click();

    // Adding to the cart keeps the choice, and with only this in the cart the chat opens with no question,
    // for the same two.
    await whatsappLink(page).click();
    await expect(page.locator('[data-order-ask]')).toBeHidden();
    await expect.poll(() => traffic.whatsapp).toHaveLength(1);
    const message = new URL(traffic.whatsapp[0] ?? '').searchParams.get('text');
    expect(message).toContain(
      fill(whatsapp().lineTemplate, {
        qty: 2,
        title: product.title,
        variant: variant.title,
        lineTotal: money(variant.price.amount * 2),
        sku: variant.sku,
      }),
    );
  });

  test('an edge tap on either button of the stuck bar works', async ({
    page,
    traffic,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect.poll(() => state(page)).toBe('stuck');
    // Read once the bar has stopped moving.
    await still(page);

    await tapLeftEdge(page, addButton(page));
    await expectCartOpen(page);
    await cartDrawer(page)
      .getByRole('button', { name: cartCopy().ariaClose })
      .click();

    // The fixture records the request and never sends it.
    await tapLeftEdge(page, whatsappLink(page));
    await expect.poll(() => traffic.whatsapp).toHaveLength(1);
    expect(new URL(traffic.whatsapp[0] ?? '').host).toBe('wa.me');
  });
});
