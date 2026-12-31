// The saved theme is applied before the first paint: a visitor who chose dark never sees a light flash.
import { THEME_KEY } from '../../src/lib/store-names';
import { headerCopy } from './support/content';
import { expect, test } from './support/fixtures';

/** Records when `<html>` gets the dark class, on the page's own clock, from before any script of the page runs. */
const WATCH_DARK = `
  window.__darkAt = null;
  new MutationObserver(() => {
    if (window.__darkAt === null && document.documentElement.classList.contains('dark'))
      window.__darkAt = performance.now();
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
`;

test('a saved dark theme is on <html> before the first paint', async ({
  page,
}) => {
  await page.addInitScript(
    `try { localStorage.setItem('${THEME_KEY}', 'dark'); } catch (e) {}`,
  );
  await page.addInitScript(WATCH_DARK);
  await page.goto('/');
  // The paint entry exists only once the browser has painted.
  await page.waitForFunction(
    () => performance.getEntriesByName('first-paint').length > 0,
  );

  const { darkAt, firstPaint } = await page.evaluate(() => ({
    darkAt: (window as unknown as { __darkAt: number | null }).__darkAt,
    firstPaint:
      performance.getEntriesByName('first-paint')[0]?.startTime ?? null,
  }));
  expect(firstPaint).not.toBeNull();
  expect(darkAt).not.toBeNull();
  expect(darkAt as number).toBeLessThanOrEqual(firstPaint as number);
  await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(
    page
      .getByRole('banner')
      .getByRole('button', { name: headerCopy().theme.toLight }),
  ).toBeVisible();
});

test('without a saved theme the page is light', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(
    page
      .getByRole('banner')
      .getByRole('button', { name: headerCopy().theme.toDark }),
  ).toBeVisible();
});
