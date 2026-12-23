// The cart drawer and the navigation drawer: Escape closes, focus goes back to the button that opened it, and a
// closed drawer is inert, so Tab and screen readers cannot reach it.
import { cartButton, expectCartOpen } from './support/cart';
import { headerCopy, navDrawerCopy } from './support/content';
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

test('the cart panel slides: its transition covers translate', async ({
  page,
}) => {
  await page.goto('/');
  // The panel moves with the `translate` property. A transition list without it moves the panel at once, with no slide.
  const transition = await page
    .locator('#cart-drawer')
    .evaluate((panel) => getComputedStyle(panel).transitionProperty);
  expect(transition.split(',').map((name) => name.trim())).toContain(
    'translate',
  );
});
