// What a phone shows before any scrolling: Inicio lets the next section peek under the hero, the Tienda search bar
// sits high and the first cards' photos are in view, and Contacto shows the opening hours with its form not far
// below. The limits are the ones the pages were built to (each page task's "done when"), measured on the phone
// viewport of the mobile project.
import type { Locator } from '@playwright/test';
import { storeHours } from './support/content';
import { expect, test } from './support/fixtures';

/** The element's box on the screen; an element that is not displayed fails the spec. */
const box = async (
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> => {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error('The element is not displayed');
  return rect;
};

test.describe('the first screen of a phone @mobile', () => {
  test.describe('Inicio at 390 x 844', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('shows the top of the section under the hero', async ({ page }) => {
      await page.goto('/');
      const heading = page.getByRole('heading', { level: 2 }).first();
      const rect = await box(heading);
      expect(rect.y).toBeLessThan(844);
    });
  });

  test.describe('Tienda at 390 x 664', () => {
    test('has the search bar high and two product photos fully in view', async ({
      page,
    }) => {
      await page.goto('/tienda/');
      const bar = await box(page.getByRole('search'));
      // 201 px was the bar's bottom edge before the green band came back under it; the build gives 193.
      expect(bar.y + bar.height).toBeLessThanOrEqual(201);
      const photos = page.locator('article[data-handle] img');
      for (const index of [0, 1]) {
        const photo = await box(photos.nth(index));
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
      const hours = await box(
        page.getByRole('main').getByText(storeHours()).first(),
      );
      expect(hours.y + hours.height).toBeLessThanOrEqual(844);
      const form = await box(page.getByRole('main').locator('form').first());
      expect(form.y).toBeLessThan(1000);
    });
  });
});
