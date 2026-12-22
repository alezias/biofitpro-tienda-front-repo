// Without JavaScript the page is complete: the heading and every section of the page are shown in full, not left
// transparent or hidden, so a visitor without scripts, or a script that never loads, still reads everything.
import type { Page } from '@playwright/test';
import { productWithFlavours } from './support/content';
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
    expect(await hiddenSections(page)).toEqual([]);
  });
}
