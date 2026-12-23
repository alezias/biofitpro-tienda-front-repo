// The scroll reveal: blocks below the screen wait a little smaller, and grow to full size as they come in.
import type { Page } from '@playwright/test';
import { products } from './support/content';
import { expect, test } from './support/fixtures';

/** The drawn width of the last card of the page, as a share of its place in the layout. */
function drawnSize(page: Page): Promise<number> {
  return page
    .locator('main article[data-handle]:visible')
    .last()
    .evaluate(
      (card) =>
        card.getBoundingClientRect().width / (card as HTMLElement).offsetWidth,
    );
}

test.describe('things grow in @mobile', () => {
  for (const path of ['/', `/producto/${products()[0]?.handle}/`]) {
    test(`a card on ${path} grows to full size as it comes in`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect.poll(() => drawnSize(page)).toBeCloseTo(0.9, 2);
      await page
        .locator('main article[data-handle]:visible')
        .last()
        .scrollIntoViewIfNeeded();
      await expect.poll(() => drawnSize(page)).toBe(1);
    });
  }

  test('with reduced motion every card is at full size', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    expect(await drawnSize(page)).toBe(1);
  });
});

test.describe('every block of a page ends at full size @mobile', () => {
  for (const path of [
    '/tienda/',
    '/tienda/combos/',
    '/nosotros/',
    '/contacto/',
    '/buscar/?q=whey',
    '/no-existe/',
  ]) {
    test(`on ${path}`, async ({ page }) => {
      await page.goto(path);
      const blocks = page.locator('main [data-grow]');
      await expect(blocks.first()).toBeAttached();
      for (const block of await blocks.all()) {
        await block.scrollIntoViewIfNeeded();
        await expect(block).toHaveCSS('opacity', '1');
      }
    });
  }
});

test('on Tienda the search bar, the banner and the chips stay still @mobile', async ({
  page,
}) => {
  await page.goto('/tienda/');
  await expect(page.locator('main [data-grow]')).toHaveCount(2);
  await expect(
    page.locator('main [data-grow] :is([role="search"], h1, nav)'),
  ).toHaveCount(0);
});
