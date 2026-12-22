// Without JavaScript the page is complete: the heading and every section of the page are shown in full, not left
// transparent or hidden, so a visitor without scripts, or a script that never loads, still reads everything.
import type { Page } from '@playwright/test';
import {
  brandsMoreLabel,
  productPageCopy,
  productWithFlavours,
} from './support/content';
import { expect, test } from './support/fixtures';

test.use({ javaScriptEnabled: false });

/** The sections of the page whose own opacity or visibility keeps them from showing. */
async function hiddenSections(page: Page): Promise<string[]> {
  return page.locator('main section').evaluateAll((elements) =>
    elements
      .filter((el) => {
        const style = getComputedStyle(el);
        return style.opacity !== '1' || style.visibility !== 'visible';
      })
      .map((el) => `${el.tagName.toLowerCase()} ${el.className}`.trim()),
  );
}

for (const [name, path] of [
  ['Inicio', '/'],
  ['Tienda', '/tienda/'],
  ['Nosotros', '/nosotros/'],
  ['Contacto', '/contacto/'],
  ['a product page', `/producto/${productWithFlavours().handle}/`],
] as const) {
  test(`${name}: the heading and every section are shown`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('main h1').first()).toBeVisible();
    expect(await page.locator('main section').count()).toBeGreaterThan(0);
    // The first screen grows in from the stylesheet alone, so the sections are read once it has ended.
    await expect.poll(() => hiddenSections(page)).toEqual([]);
  });
}

test.describe('on a phone @mobile', () => {
  test('Nosotros shows every brand, with no button for the rest', async ({
    page,
  }) => {
    await page.goto('/nosotros/');
    const brands = page.locator('[data-brands] li');
    const count = await brands.count();
    expect(count).toBeGreaterThan(0);
    await expect(brands.filter({ visible: true })).toHaveCount(count);
    await expect(
      page.getByRole('button', { name: brandsMoreLabel() }),
    ).toBeHidden();
  });

  test('a product page has the quantity and both buy buttons with their labels', async ({
    page,
  }) => {
    const copy = productPageCopy();
    await page.goto(`/producto/${productWithFlavours().handle}/`);
    const bar = page.locator('[data-product-bar]');
    await expect(bar.locator('[data-quantity]')).toBeVisible();
    for (const label of [copy.addToCart, copy.orderWhatsapp]) {
      const text = bar.getByText(label, { exact: true });
      await expect(text).toBeVisible();
      await expect(text).toHaveCSS('opacity', '1');
    }
  });
});
