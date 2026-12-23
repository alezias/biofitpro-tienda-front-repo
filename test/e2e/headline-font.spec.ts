// The headline font is preloaded on the product page only. Its title is set in Fraunces at once, so the
// preload lets the face arrive early; the home page does not preload it, since a preload there delayed its LCP.
import type { Page } from '@playwright/test';
import { productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

const MANROPE = '/fonts/Manrope-Latin-Variable.woff2';
const FRAUNCES_SEMIBOLD = '/fonts/Fraunces-SemiBold.woff2';

/** The preloaded font files of the page, in document order. */
async function preloads(page: Page): Promise<string[]> {
  return page
    .locator('head link[rel="preload"][as="font"]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
}

test('the product page preloads Fraunces SemiBold for its title', async ({
  page,
}) => {
  await page.goto(`/producto/${productWithFlavours().handle}/`);
  expect(await preloads(page)).toEqual([MANROPE, FRAUNCES_SEMIBOLD]);
});

test('the home page preloads the body font only', async ({ page }) => {
  await page.goto('/');
  expect(await preloads(page)).toEqual([MANROPE]);
});
