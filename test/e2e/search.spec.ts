// Search: the header box lists matches as you type and Enter opens the results page; the results page reads
// its text from the address and lists the matching products.
import {
  categories,
  fill,
  plain,
  products,
  searchCopy,
  searchPageCopy,
} from './support/content';
import { expect, test } from './support/fixtures';

const QUERY = 'proteina';

/** The products whose title, brand or category the query is part of, as the site's search matches them. */
function matches(query: string): string[] {
  const names = new Map(categories().map((c) => [c.handle, c.title]));
  return products()
    .filter((p) =>
      plain(
        [
          p.title,
          p.brand,
          ...p.tags,
          ...p.categories.map((c) => names.get(c) ?? ''),
        ].join(' '),
      ).includes(query),
    )
    .map((p) => p.title);
}

test('typing in the header box lists matching products, and Enter opens the results page', async ({
  page,
}) => {
  const search = searchCopy();
  const expected = matches(QUERY);
  expect(expected.length).toBeGreaterThan(0);
  await page.goto('/');
  await page.getByRole('button', { name: search.openLabel }).click();
  const box = page.getByRole('combobox', { name: search.inputLabel });
  await expect(box).toBeFocused();

  await box.pressSequentially(QUERY);
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible();
  // Every option is a product the query matches.
  const shown = await options.allInnerTexts();
  expect(shown.length).toBeGreaterThan(0);
  for (const text of shown)
    expect(expected.some((title) => text.includes(title))).toBe(true);

  await box.press('Enter');
  await expect(page).toHaveURL(`/buscar/?q=${QUERY}`);
});

test('the results page lists the matches of the text in its address', async ({
  page,
}) => {
  const expected = matches(QUERY);
  await page.goto(`/buscar/?q=${QUERY}`);

  // The count is for the query, so the ranking arrived and the page is not showing every product.
  const { one, many } = searchPageCopy().resultCount;
  await expect(
    page.getByText(
      fill(expected.length === 1 ? one : many, {
        n: expected.length,
        q: QUERY,
      }),
      { exact: true },
    ),
  ).toBeVisible();
  for (const title of expected)
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();
});
