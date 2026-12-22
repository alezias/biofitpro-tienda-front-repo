// The questions: a footer link opens its question on the home page and scrolls to it. The open question and
// the scroll are what a browser shows, so the spec runs here, on the desktop project.
import { footerHelpCopy } from './support/content';
import { expect, test } from './support/fixtures';

test('the footer shipping link opens the shipping question on the home page', async ({
  page,
}) => {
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
});
