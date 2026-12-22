// Without JavaScript the page is complete: every element that reveals itself on scroll is shown in full, not
// left transparent. The reveal starts hidden only when a script runs, so a visitor without scripts, or a script
// that never loads, still reads everything.
import type { Page } from '@playwright/test';
import { productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

test.use({ javaScriptEnabled: false });

const REVEALED =
  '[data-motion-move], [data-motion-move="cascade"] > *, [data-reveal]';

/** The revealed elements whose own opacity or visibility keeps them from showing. */
async function hiddenRevealed(page: Page): Promise<string[]> {
  return page.locator(REVEALED).evaluateAll((elements) =>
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
  test(`${name}: every revealed section is shown`, async ({ page }) => {
    await page.goto(path);
    expect(await page.locator(REVEALED).count()).toBeGreaterThan(0);
    expect(await hiddenRevealed(page)).toEqual([]);
  });
}
