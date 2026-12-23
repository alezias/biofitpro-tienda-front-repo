// The cart drawer and the navigation drawer: Escape closes, focus goes back to the button that opened it, and a
// closed drawer is inert, so Tab and screen readers cannot reach it.
import type { Page } from '@playwright/test';
import { addProduct, cartButton, expectCartOpen } from './support/cart';
import {
  headerCopy,
  money,
  navDrawerCopy,
  productPageCopy,
  productWithFlavours,
} from './support/content';
import { expect, test } from './support/fixtures';

// The page's own regions, as direct children of <body> (the header, the main area and the footer).
const REGION = {
  banner: 'header',
  main: 'main',
  contentinfo: 'footer',
} as const;

test('the cart drawer: Escape closes it, focus returns to the cart button, the closed drawer is inert', async ({
  page,
}) => {
  await page.goto('/');
  // By its id: the closed cart is hidden, and a hidden dialog has no role to be found by.
  const drawer = page.locator('#cart-drawer');
  await expect(drawer).toHaveAttribute('inert', '');

  await cartButton(page).click();
  await expectCartOpen(page);
  await expect(drawer).not.toHaveAttribute('inert');
  await expect(cartButton(page)).toHaveAttribute('aria-expanded', 'true');
  // The page behind the open drawer is inert; the drawer and its backdrop are not.
  for (const region of ['banner', 'main', 'contentinfo'] as const) {
    await expect(
      page.locator(`body > :is(${REGION[region]})`).first(),
    ).toHaveAttribute('inert', '');
  }
  await expect(page.locator('#cart-backdrop')).not.toHaveAttribute('inert');

  // Shift+Tab from the first control wraps inside the drawer; focus never leaves it.
  await page.keyboard.press('Shift+Tab');
  await expect(drawer.locator(':focus')).toHaveCount(1);

  await page.keyboard.press('Escape');
  await expect(drawer).toHaveAttribute('inert', '');
  await expect(drawer).not.toBeInViewport();
  for (const region of ['banner', 'main', 'contentinfo'] as const) {
    await expect(
      page.locator(`body > :is(${REGION[region]})`).first(),
    ).not.toHaveAttribute('inert');
  }
  await expect(cartButton(page)).toBeFocused();
  await expect(cartButton(page)).toHaveAttribute('aria-expanded', 'false');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the navigation drawer: Escape closes it, focus returns to the menu button, the closed drawer is inert', async ({
    page,
  }) => {
    await page.goto('/');
    const drawer = page.getByRole('dialog', {
      name: navDrawerCopy().ariaDrawer,
    });
    const menu = page.getByRole('button', { name: headerCopy().aria.menu });
    await expect(drawer).toHaveAttribute('inert', '');

    await menu.click();
    await expect(drawer).toBeInViewport();
    await expect(drawer).not.toHaveAttribute('inert');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(drawer.locator(':focus')).toHaveCount(1);
    await expect(page.locator('body > main')).toHaveAttribute('inert', '');
    await expect(page.locator('#nav-backdrop')).not.toHaveAttribute('inert');

    await page.keyboard.press('Escape');
    await expect(drawer).toHaveAttribute('inert', '');
    await expect(drawer).not.toBeInViewport();
    await expect(page.locator('body > main')).not.toHaveAttribute('inert');
    await expect(menu).toBeFocused();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
});

test('with the chosen flavour in the cart the green button opens the cart, with no question', async ({
  page,
  traffic,
}) => {
  const product = productWithFlavours();
  const variant = product.variants.find((each) => each.available);
  if (!variant) throw new Error('The product has no flavour to buy');
  await addProduct(page, product, variant, 0);
  await page.keyboard.press('Escape');
  const more = page.getByRole('button', {
    name: productPageCopy().quantityIncrease,
  });
  await more.click();
  await more.click();

  await page.locator('[data-order-whatsapp] a').click();
  await expectCartOpen(page);
  await expect(
    page.locator(`#cart-drawer [data-line="${variant.id}"]`),
  ).toContainText(money(variant.price.amount * 3));
  await expect(page.locator('[data-order-ask]')).toBeHidden();
  expect(traffic.whatsapp).toHaveLength(0);

  // The same return as after the header's button.
  await page.keyboard.press('Escape');
  await expect(cartButton(page)).toBeFocused();
});

test('the closed cart is not shown while the window changes width', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  const cart = page.locator('#cart-drawer');
  await expect(cart).toBeHidden();
  // Read at once: the move from below to the side would still be under way.
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 664 });
    expect(await cart.isVisible()).toBe(false);
  }
});

/**
 * Clicks an element that opens or closes a panel and reads where the panel is at the start, half way and at the end
 * of its slide. The slide is stopped at each point, so the result does not depend on the speed of the machine. A
 * panel that jumps has no slide: the result is null.
 */
function readSlide(
  page: Page,
  slide: { panel: string; moves: 'translate' | 'transform'; clicked: string },
) {
  return page.evaluate(({ panel: selector, moves, clicked }) => {
    const panel = document.querySelector<HTMLElement>(selector);
    const target = document.querySelector<HTMLElement>(clicked);
    if (!panel || !target) throw new Error('The panel is not on the page');
    // The closed place is what the slide starts from, so the browser must have drawn it.
    panel.getBoundingClientRect();
    target.click();
    const move = panel
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSTransition &&
          animation.transitionProperty === moves,
      );
    if (!move) return null;
    move.pause();
    const duration = Number(move.effect?.getComputedTiming().duration);
    const placeAt = (share: number) => {
      move.currentTime = duration * share;
      const { x, y } = panel.getBoundingClientRect();
      return { x, y };
    };
    const start = placeAt(0);
    const middle = placeAt(0.5);
    const shown = getComputedStyle(panel).visibility === 'visible';
    const end = placeAt(1);
    move.finish();
    return { start, middle, shown, end };
  }, slide);
}

type Slide = Awaited<ReturnType<typeof readSlide>>;

/** The panel moved from one place to the other through the middle, in sight all the way. */
function expectSlide(slide: Slide, axis: 'x' | 'y', way: 'in' | 'out'): void {
  if (!slide) throw new Error(`The panel goes ${way} with no slide`);
  // Hidden too early, the panel would vanish instead of sliding out.
  expect(slide.shown).toBe(true);
  const [outer, inner] =
    way === 'in' ? [slide.start, slide.end] : [slide.end, slide.start];
  expect(slide.middle[axis]).toBeLessThan(outer[axis]);
  expect(slide.middle[axis]).toBeGreaterThan(inner[axis]);
}

for (const { device, viewport, axis } of [
  { device: 'phone', viewport: { width: 390, height: 664 }, axis: 'y' },
  { device: 'computer', viewport: { width: 1280, height: 800 }, axis: 'x' },
] as const) {
  test(`the cart slides in and out on a ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const cart = { panel: '#cart-drawer', moves: 'translate' } as const;
    await expect(page.locator(cart.panel)).toHaveAttribute('inert', '');

    const opening = await readSlide(page, { ...cart, clicked: '#cart-button' });
    expectSlide(opening, axis, 'in');
    await expectCartOpen(page);

    const closing = await readSlide(page, {
      ...cart,
      clicked: '#cart-backdrop',
    });
    expectSlide(closing, axis, 'out');
    await expect(page.locator(cart.panel)).toBeHidden();
  });

  test(`the question before ordering slides in and out on a ${device}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const product = productWithFlavours();
    const variant = product.variants.find((each) => each.available);
    if (!variant) throw new Error('The product has no flavour to buy');
    await addProduct(page, product, variant, 0);
    await page.keyboard.press('Escape');
    await expect(page.locator('#cart-drawer')).toBeHidden();
    // With the chosen flavour in the cart the button opens the cart, so another one is chosen.
    const other = product.variants.find(
      (each) => each.available && each.id !== variant.id,
    );
    if (!other) throw new Error('The product needs two flavours to buy');
    await page.getByRole('button', { name: other.title, exact: true }).click();
    const question = { panel: '[data-ask-panel]', moves: 'transform' } as const;

    const opening = await readSlide(page, {
      ...question,
      clicked: '[data-order-whatsapp] a',
    });
    expectSlide(opening, 'y', 'in');
    await expect(page.locator(question.panel)).toBeInViewport();

    const closing = await readSlide(page, {
      ...question,
      clicked: '[data-ask-cancel] button',
    });
    expectSlide(closing, 'y', 'out');
    await expect(page.locator(question.panel)).toBeHidden();
  });
}
