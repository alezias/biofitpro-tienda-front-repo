// Focus never lands in something the reveal still hides: Tab from the top of Inicio into the offers band and
// its button is already visible, with no wait for the card around it to arrive.
import { offersButtonLabel } from './support/content';
import { expect, test } from './support/fixtures';

const MOST_TABS = 400;

test('Tab into the offers band from the top of Inicio: the button is visible at once', async ({
  page,
}) => {
  const label = offersButtonLabel();
  const button = page.getByRole('link', { name: label });
  await page.goto('/');

  for (let tabs = 0; tabs < MOST_TABS; tabs++) {
    await page.keyboard.press('Tab');
    const reached = await page.evaluate(
      (text) => document.activeElement?.textContent?.includes(text) ?? false,
      label,
    );
    if (reached) break;
  }
  await expect(button).toBeFocused();

  // Read in the same turn as the focus: the card may be mid-reveal a moment later, but never hidden.
  const opacity = await button.evaluate((element) => {
    let product = 1;
    for (let el: Element | null = element; el; el = el.parentElement)
      product *= Number(getComputedStyle(el).opacity);
    return product;
  });
  expect(opacity).toBe(1);
});
