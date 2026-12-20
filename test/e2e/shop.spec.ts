// The shop: "Ver más productos" adds a page of cards, and a category chip opens its category.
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
