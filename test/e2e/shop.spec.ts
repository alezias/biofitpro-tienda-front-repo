// The shop: "Ver más productos" adds a page of cards, a category chip opens its category, and the inline
// search bar stays clear of the header on a phone when its field takes focus.
import type { Page } from '@playwright/test';
import { categories, collectionCopy, fill, products } from './support/content';
import { expect, test } from './support/fixtures';

test('"Ver más productos" adds a page of cards', async ({ page }) => {
  const copy = collectionCopy();
  const total = products().length;
  await page.goto('/tienda/');
  const listing = page.locator('[data-listing]');
  const size = Number(await listing.getAttribute('data-page-size'));
  const cards = listing.getByRole('heading', { level: 2 });
  const more = page.getByRole('button', { name: copy.loadMoreLabel });
  expect(size).toBeGreaterThan(0);
  expect(total).toBeGreaterThan(size);

  await expect(cards).toHaveCount(size);
  await expect(
    page.getByText(fill(copy.resultCount.many, { shown: size, total })),
  ).toBeVisible();

  await more.click();
  await expect(cards).toHaveCount(size * 2);
  await expect(
    page.getByText(fill(copy.resultCount.many, { shown: size * 2, total })),
  ).toBeVisible();
  await expect(more).toBeFocused();
});

test('a category chip opens its category', async ({ page }) => {
  const copy = collectionCopy();
  const [category] = categories();
  if (!category) throw new Error('The catalog has no category');
  const inCategory = products().filter((p) =>
    p.categories.includes(category.handle),
  );
  await page.goto('/tienda/');
  await page
    .getByRole('navigation', { name: copy.categoriesLabel })
    .getByRole('link', { name: category.title })
    .click();

  await expect(page).toHaveURL(`/tienda/${category.handle}/`);
  await expect(
    page.getByRole('heading', { level: 1, name: category.title }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: copy.categoriesLabel })
      .getByRole('link', { name: category.title }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByText(
      fill(
        inCategory.length === 1 ? copy.resultCount.one : copy.resultCount.many,
        {
          shown: Math.min(inCategory.length, 12),
          total: inCategory.length,
        },
      ),
    ),
  ).toBeVisible();
});

/** The gap, in CSS pixels, between the bottom of the site header and the top of the inline search bar. */
async function gapUnderHeader(page: Page): Promise<number> {
  const header = await page.getByRole('banner').boundingBox();
  const bar = await page.getByRole('search').boundingBox();
  if (!header || !bar)
    throw new Error('The header or the search bar is missing');
  return bar.y - (header.y + header.height);
}

test.describe('the inline search bar on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 } });

  test('focusing its field brings the bar to 8 px under the header', async ({
    page,
  }) => {
    await page.goto('/tienda/');
    const field = page.getByRole('search').getByRole('combobox');
    await field.click();
    await expect(field).toBeFocused();
    await expect.poll(() => gapUnderHeader(page)).toBeLessThanOrEqual(12);
    expect(await gapUnderHeader(page)).toBeGreaterThanOrEqual(4);
  });
});

test.describe('the inline search bar on a large screen', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('focusing its field does not move the page', async ({ page }) => {
    await page.goto('/tienda/');
    const bar = page.getByRole('search');
    const before = await bar.boundingBox();
    await bar.getByRole('combobox').click();
    await expect(bar.getByRole('combobox')).toBeFocused();
    expect(await bar.boundingBox()).toEqual(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
