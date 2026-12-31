// How a product's photos are chosen in a narrow window: small photos for a mouse, dots on a touch phone. No
// product of the store has two photos yet, so the spec puts the classes of the two parts, read from their
// components, on a real product page: what is checked is what the built stylesheet shows.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { products } from './support/content';
import { expect, test } from './support/fixtures';

const COMPONENTS = join(import.meta.dirname, '../../src/components/product');

function classesOf(file: string, pattern: RegExp): string {
  const found = pattern.exec(readFileSync(join(COMPONENTS, file), 'utf8'))?.[1];
  if (!found) throw new Error(`No classes found in ${file}`);
  return found;
}

async function openWithChoosers(page: Page) {
  await page.goto(`/producto/${products()[0]?.handle}/`);
  await page.evaluate(
    ([small, dots]) => {
      for (const [id, classes] of [
        ['small-photos', small],
        ['dots', dots],
      ]) {
        const part = document.createElement('div');
        part.id = id as string;
        part.className = classes as string;
        part.textContent = id as string;
        document.querySelector('main')?.prepend(part);
      }
    },
    [
      classesOf('ProductPhotoChooser.astro', /<div class="(mt-3 [^"]*)"/),
      classesOf('ProductGallery.astro', /data-photo-dots class="([^"]*)"/),
    ],
  );
  return { small: page.locator('#small-photos'), dots: page.locator('#dots') };
}

test('a mouse in a narrow window gets the small photos, not the dots', async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 800 });
  const { small, dots } = await openWithChoosers(page);

  await expect(small).toBeVisible();
  await expect(dots).toBeHidden();
});

test('a touch phone gets the dots, not the small photos @mobile', async ({
  page,
}) => {
  const { small, dots } = await openWithChoosers(page);

  await expect(dots).toBeVisible();
  await expect(small).toBeHidden();
});
