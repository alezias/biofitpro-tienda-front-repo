// The column of page sections: when a section goes from the middle of a page, the two left beside it keep the page's
// gap between them. Each section is taken out on a fresh load, so one removal does not change the next. The gap is
// read from the column; the expected value is the design's, per width (docs/development/implementation.md, section 8).
import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { settledBox } from './support/layout';

// Only the sections count: a page may keep a script beside them in the column, which takes no room.
const SECTIONS = 'main .page-column > section';

/** How many sections the page's column holds, and the gap the column sets between them. */
async function columnOf(page: Page): Promise<{ count: number; gap: number }> {
  return page.locator('main .page-column').evaluate((column) => ({
    count: column.querySelectorAll(':scope > section').length,
    gap: Number.parseFloat(getComputedStyle(column).rowGap),
  }));
}

/**
 * Takes out the section at `index`, and measures the space left between the section above and the one below. A
 * negative bottom margin on the section above is part of the layout (the home hero's on a phone), so it comes back
 * as `overlap` for the check to allow for.
 */
async function removeAndMeasure(
  page: Page,
  index: number,
): Promise<{ between: number; overlap: number }> {
  await page
    .locator(SECTIONS)
    .nth(index)
    .evaluate((section) => section.remove());
  const above = page.locator(SECTIONS).nth(index - 1);
  const upper = await settledBox(above);
  const lower = await settledBox(page.locator(SECTIONS).nth(index));
  const overlap = await above.evaluate((section) =>
    Math.min(0, Number.parseFloat(getComputedStyle(section).marginBottom)),
  );
  return { between: lower.y - (upper.y + upper.height), overlap };
}

/** Takes out each section between the first and the last of the page, and checks the gap left at each removal. */
async function takeOutEachMiddleSection(
  page: Page,
  path: string,
  expectedGap: number,
): Promise<void> {
  await page.goto(path);
  const { count, gap } = await columnOf(page);
  expect(count).toBeGreaterThan(2);
  expect(gap).toBe(expectedGap);
  for (let index = 1; index < count - 1; index++) {
    await page.goto(path);
    const { between, overlap } = await removeAndMeasure(page, index);
    expect(between).toBeCloseTo(expectedGap + overlap, 0);
  }
}

test.describe('a page keeps its gap when a section goes', () => {
  test('on Nosotros the two left beside a removed section keep 80 px apart', async ({
    page,
  }) => {
    await takeOutEachMiddleSection(page, '/nosotros/', 80);
  });

  test('on the home page the two left beside a removed section keep 64 px apart', async ({
    page,
  }) => {
    await takeOutEachMiddleSection(page, '/', 64);
  });
});

test.describe('a page keeps its gap when a section goes @mobile', () => {
  test('on Nosotros the two left beside a removed section keep 56 px apart', async ({
    page,
  }) => {
    await takeOutEachMiddleSection(page, '/nosotros/', 56);
  });

  test('on the home page the two left beside a removed section keep 64 px apart', async ({
    page,
  }) => {
    await takeOutEachMiddleSection(page, '/', 64);
  });
});
