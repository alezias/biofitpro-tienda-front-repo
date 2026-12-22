// The questions: a footer link opens its question on the home page and scrolls to it. The open question, the
// scroll and the reveal that moves the question on its way are what a browser shows, so the specs run here, on
// the desktop project, with the motion of the page on.
import type { Locator, Page } from '@playwright/test';
import { footerHelpCopy } from './support/content';
import { expect, test } from './support/fixtures';

/** The top edge of the question's summary in the viewport, in pixels. */
const summaryTop = (question: Locator) =>
  question
    .locator('summary')
    .evaluate((summary) => Math.round(summary.getBoundingClientRect().top));

/** Follows the footer's shipping link from Nosotros, and checks that the question lands under the header. */
async function landsUnderHeader(page: Page): Promise<void> {
  const help = footerHelpCopy();
  await page.goto('/nosotros/');
  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: help.shipping, exact: true })
    .click();

  await expect(page).toHaveURL(/\/#faq-envios$/);
  const question = page.locator('#faq-envios');
  await expect(question).toHaveJSProperty('open', true);
  await expect(question.locator('summary')).toBeInViewport();
  // The scroll margin of the question (96 px) keeps it clear of the header, and the reveal of its group
  // moves it no further once it has finished.
  await expect
    .poll(async () => Math.abs((await summaryTop(question)) - 96) <= 2)
    .toBe(true);
}

test('the footer shipping link opens the shipping question on the home page, under the header', async ({
  page,
}) => {
  await landsUnderHeader(page);
});

test('on a phone the shipping question also lands under the header', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await landsUnderHeader(page);
});

test('a second click on the footer link reopens the shipping question after it was closed', async ({
  page,
}) => {
  const help = footerHelpCopy();
  await page.goto('/');
  const link = page
    .getByRole('contentinfo')
    .getByRole('link', { name: help.shipping, exact: true });
  const question = page.locator('#faq-envios');

  await link.click();
  await expect(question).toHaveJSProperty('open', true);
  await question.locator('summary').click();
  await expect(question).toHaveJSProperty('open', false);

  // The address does not change on the second click, so only the click reopens the question.
  await link.click();
  await expect(question).toHaveJSProperty('open', true);
});

test('a scroll of the visitor while the question lands is kept, and the question is not pulled back', async ({
  page,
}) => {
  const help = footerHelpCopy();
  await page.goto('/nosotros/');
  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: help.shipping, exact: true })
    .click();
  await expect(page).toHaveURL(/\/#faq-envios$/);

  // The visitor scrolls elsewhere while the page is still on its way to the question.
  await page.waitForFunction(() => window.scrollY > 500);
  await page.evaluate(() =>
    window.scrollTo({ top: 1000, behavior: 'instant' }),
  );
  // Long enough for the correction's window to pass: it must not move the page now.
  await page.evaluate(
    () => new Promise((resolve) => setTimeout(resolve, 2500)),
  );
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(3000);
});
