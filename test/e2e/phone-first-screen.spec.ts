// What a phone shows before any scrolling: Inicio lets the next section peek under the hero, the Tienda search bar
// sits high and the first cards' photos are in view, and Contacto shows the opening hours with its form not far
// below. The limits are the ones the pages were built to (each page task's "done when"), measured on the phone
// viewport of the mobile project.
import { firstHomeCategoryTitle, storeHours } from './support/content';
import { expect, test } from './support/fixtures';
import { firstLineBox, settledBox } from './support/layout';

test.describe('the first screen of a phone @mobile', () => {
  // Reveals show at once, so no section is measured while it is still sliding in.
  test.use({ reducedMotion: 'reduce' });

  test.describe('Inicio at 390 x 844', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('shows the top of the section under the hero', async ({ page }) => {
      await page.goto('/');
      const heading = page.getByRole('heading', { level: 2 }).first();
      const rect = await settledBox(heading);
      expect(rect.y).toBeLessThan(844);
    });

    test('shows the top of the first category tile under the hero', async ({
      page,
    }) => {
      await page.goto('/');
      const tile = page
        .getByRole('main')
        .getByRole('link', { name: firstHomeCategoryTitle() })
        .first();
      const rect = await settledBox(tile);
      expect(rect.y).toBeLessThan(844);
    });
  });

  test.describe('Inicio at 390 x 740', () => {
    test.use({ viewport: { width: 390, height: 740 } });

    test('shows the first line of the heading under the hero', async ({
      page,
    }) => {
      await page.goto('/');
      const heading = page.getByRole('heading', { level: 2 }).first();
      // The eyebrow sits above the heading, so a visible first line means the eyebrow is visible too.
      const line = await firstLineBox(heading);
      expect(line.y + line.height).toBeLessThanOrEqual(740);
    });
  });

  test.describe('Tienda at 390 x 664', () => {
    test('has the search bar high and two product photos fully in view', async ({
      page,
    }) => {
      await page.goto('/tienda/');
      const bar = await settledBox(page.getByRole('search'));
      // 201 px was the bar's bottom edge before the green band came back under it; the build gives 193.
      expect(bar.y + bar.height).toBeLessThanOrEqual(201);
      const photos = page.locator('article[data-handle] img');
      for (const index of [0, 1]) {
        const photo = await settledBox(photos.nth(index));
        expect(photo.y).toBeGreaterThan(0);
        expect(photo.y + photo.height).toBeLessThanOrEqual(664);
      }
    });
  });

  test.describe('Contacto at 390 x 844', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('shows the opening hours, and its form starts above 1000 px', async ({
      page,
    }) => {
      await page.goto('/contacto/');
      const hours = await settledBox(
        page.getByRole('main').getByText(storeHours()).first(),
      );
      expect(hours.y + hours.height).toBeLessThanOrEqual(844);
      const form = await settledBox(
        page.getByRole('main').locator('form').first(),
      );
      expect(form.y).toBeLessThan(1000);
    });
  });
});
