// No page scrolls sideways, at the phone and tablet widths where it used to happen and on a wide screen:
// the page is never wider than the window, also with the cart open.
import type { Page } from '@playwright/test';
import { addProduct, cartDrawer } from './support/cart';
import { categories, productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

const WIDTHS = [320, 360, 390, 768, 1440];
const HEIGHT = 800;

/** How far the page is wider than the window, in pixels: 0 or less is fine. */
async function overflow(page: Page): Promise<number> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const root = document.documentElement;
    return Math.max(
      root.scrollWidth - root.clientWidth,
      document.body.scrollWidth - root.clientWidth,
    );
  });
}

interface Target {
  name: string;
  path: string;
  /** What to wait for once the page has loaded, when it fills in after load. */
  ready?: (page: Page) => Promise<void>;
}

function pagesToCheck(): Target[] {
  const [category] = categories();
  if (!category) throw new Error('The catalog has no category');
  return [
    { name: 'Inicio', path: '/' },
    { name: 'Tienda', path: '/tienda/' },
    { name: 'a category', path: `/tienda/${category.handle}/` },
    { name: 'a product', path: `/producto/${productWithFlavours().handle}/` },
    {
      name: 'search results',
      path: '/buscar/?q=proteina',
      // The results are hidden until the ranking is ready.
      ready: (page) =>
        expect(page.locator('html')).not.toHaveAttribute('data-search-pending'),
    },
    { name: 'Contacto', path: '/contacto/' },
    { name: 'Nosotros', path: '/nosotros/' },
    { name: 'the 404 page', path: '/no-existe-esta-pagina/' },
  ];
}

for (const width of WIDTHS) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: HEIGHT } });

    test('no page scrolls sideways', async ({ page }) => {
      for (const { name, path, ready } of pagesToCheck()) {
        await page.goto(path);
        await ready?.(page);
        expect(await overflow(page), `${name} (${path})`).toBeLessThanOrEqual(
          0,
        );
      }
    });
  });
}

test.describe('with the cart open', () => {
  test.use({ viewport: { width: 320, height: HEIGHT } });

  test('a product page with a line in the cart does not scroll sideways', async ({
    page,
  }) => {
    const product = productWithFlavours();
    const variant = product.variants[0];
    if (!variant) throw new Error('The product has no variant');
    // Two units, so the line also shows the price of one unit.
    await addProduct(page, product, variant, 1);
    await expect(cartDrawer(page)).toBeInViewport();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});
