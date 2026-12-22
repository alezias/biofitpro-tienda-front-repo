// The reveals of the other pages. The product page moves only below its buy box: nothing in the section that holds
// the gallery and the buy box is marked. Tienda's grid cascades, the cards that "Ver más" shows cascade too, and
// the focus stays on its button. A field of the contact form is shown the moment it takes focus, though the form
// sits in an animated block. With reduced motion on, each of these pages is shown in full.
import type { Page } from '@playwright/test';
import { productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

const MOVED = '[data-motion-move], [data-motion-move="cascade"] > *';

/** How many displayed, marked elements inside `scope` still carry an inline opacity or transform from the reveal. */
function stillHidden(scope: string): (page: Page) => Promise<number> {
  return (page) =>
    page.evaluate(
      ([selector, root]) => {
        const area = document.querySelector(root);
        if (!area) throw new Error(`no ${root} on the page`);
        return [...area.querySelectorAll<HTMLElement>(selector)].filter(
          (el) =>
            el.getClientRects().length > 0 &&
            (el.style.opacity !== '' || el.style.transform !== ''),
        ).length;
      },
      [MOVED, scope] as const,
    );
}

test('the product page marks nothing in the section with its gallery and buy box', async ({
  page,
}) => {
  await page.goto(`/producto/${productWithFlavours().handle}/`);
  const moved = await page.evaluate((selector) => {
    const section = document
      .querySelector('[data-product-order]')
      ?.closest('section');
    if (!section) throw new Error('the product page has no buy box');
    return section.querySelectorAll(selector).length;
  }, MOVED);
  expect(moved).toBe(0);
});

test('Tienda: "Ver más" shows its cards with the cascade and keeps the focus on its button', async ({
  page,
}) => {
  await page.goto('/tienda/');
  const more = page.getByRole('button', { name: 'Ver más productos' });
  await more.focus();
  await more.press('Enter');
  // The thirteenth card is the first one "Ver más" shows. It starts hidden, and its inline start state is removed
  // once it has cascaded in.
  const card = page.locator('[data-listing-card]').nth(12);
  await card.scrollIntoViewIfNeeded();
  await expect.poll(() => card.evaluate((el) => el.style.opacity)).toBe('');
  await expect(more).toBeFocused();
});

test('a field of the contact form is shown the moment it takes focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 360 });
  await page.goto('/contacto/');
  // The form is below the screen, so its block is still hidden; focusing the field shows it at once.
  const opacity = await page.evaluate(() => {
    const field =
      document.querySelector<HTMLTextAreaElement>('#contact-message');
    const block = field?.closest('section');
    if (!field || !block)
      throw new Error('the contact form is not on the page');
    field.focus();
    return getComputedStyle(block).opacity;
  });
  expect(opacity).toBe('1');
});

for (const [name, path] of [
  ['Tienda', '/tienda/'],
  ['Nosotros', '/nosotros/'],
  ['Contacto', '/contacto/'],
  ['a product page', `/producto/${productWithFlavours().handle}/`],
] as const) {
  test.describe(`${name} with reduced motion`, () => {
    test.use({ reducedMotion: 'reduce' });

    test('shows every block at once, with nothing held back', async ({
      page,
    }) => {
      await page.goto(path);
      expect(await page.locator(MOVED).count()).toBeGreaterThan(0);
      expect(await stillHidden('body')(page)).toBe(0);
    });
  });
}
