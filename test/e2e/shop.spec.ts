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

/** What the page reports about the header, the visual viewport and the inline search bar. */
interface BarState {
  readonly headerTop: number;
  readonly headerHeight: number;
  readonly barTop: number;
  readonly pan: number;
}

/** Reads the header's and the bar's tops in the layout viewport, and how far the visual viewport is panned. */
async function readBarState(page: Page): Promise<BarState> {
  return page.evaluate(() => {
    const header = document
      .getElementById('site-header')
      ?.getBoundingClientRect();
    const bar = document
      .querySelector('[role="search"]')
      ?.getBoundingClientRect();
    if (!header || !bar)
      throw new Error('The header or the search bar is missing');
    return {
      headerTop: header.top,
      headerHeight: header.height,
      barTop: bar.top,
      pan: window.visualViewport?.offsetTop ?? 0,
    };
  });
}

test.describe('the inline search bar on a phone', () => {
  test.use({
    viewport: { width: 390, height: 664 },
    isMobile: true,
    hasTouch: true,
  });

  // Headless Chromium has no on-screen keyboard, so it cannot pan the visual viewport the way a phone does.
  // These check where the bar and the header end up; the phone check by hand is the gate for the keyboard.
  for (const scrollY of [0, 150, 400]) {
    test(`tapping its field from ${scrollY} px down puts the bar 8 px under an intact header`, async ({
      page,
    }) => {
      await page.goto('/tienda/');
      await page.evaluate((y) => window.scrollTo(0, y), scrollY);
      const field = page.getByRole('search').getByRole('combobox');
      await field.tap();
      await expect(field).toBeFocused();
      await expect
        .poll(async () => {
          const s = await readBarState(page);
          return Math.abs(s.barTop - (s.headerHeight + 8)) <= 4;
        })
        .toBe(true);
      const state = await readBarState(page);
      expect(state.headerTop).toBe(0);
      expect(state.pan).toBe(0);
    });
  }

  test('undoes a pan of the visual viewport that follows the tap', async ({
    page,
    context,
  }) => {
    await page.goto('/tienda/');
    const field = page.getByRole('search').getByRole('combobox');
    await field.tap();
    await expect(field).toBeFocused();
    // A zoomed page stands in for the keyboard: scrolling the bar into view pans the visual viewport, as the
    // browser does for a field the keyboard would hide, and a change of zoom is a visual viewport resize.
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.5 });
    await page.evaluate(() => {
      document
        .querySelector('[role="search"]')
        ?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    expect((await readBarState(page)).pan).toBeGreaterThan(0);
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.6 });
    await expect.poll(async () => (await readBarState(page)).pan).toBe(0);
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
