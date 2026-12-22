// The brands of Nosotros on a phone: the first ones and a button that shows the rest.
import { brandsMoreLabel } from './support/content';
import { expect, test } from './support/fixtures';

test('the brands button shows the rest and moves focus to the first new one @mobile', async ({
  page,
}) => {
  await page.goto('/nosotros/');
  const brands = page.locator('[data-brands] li');
  const shown = brands.filter({ visible: true });
  const total = await brands.count();
  const first = await shown.count();
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(total);

  const more = page.getByRole('button', { name: brandsMoreLabel() });
  await more.click();
  await expect(shown).toHaveCount(total);
  await expect(more).toBeHidden();
  await expect(brands.nth(first).getByRole('link')).toBeFocused();
});
