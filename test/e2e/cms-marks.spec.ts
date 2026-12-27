// The marks the CMS reads (data-cms) name the content files, so only its preview build writes them: the built
// site has none, neither in its pages nor in what the cart's script draws.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { addProduct } from './support/cart';
import { productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

const DIST = join(import.meta.dirname, '..', '..', 'dist');

test('no built page holds a data-cms mark', () => {
  const pages = readdirSync(DIST, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.html'))
    .map((name) => join(DIST, name));
  expect(pages.length).toBeGreaterThan(5);
  const marked = pages
    .filter((page) => readFileSync(page, 'utf8').includes('data-cms'))
    .map((page) => relative(DIST, page));
  expect(marked).toEqual([]);
});

test('the open cart draws no data-cms mark', async ({ page }) => {
  const product = productWithFlavours();
  const variant = product.variants[0];
  if (!variant) throw new Error('The product has no flavour');
  await addProduct(page, product, variant, 1);
  await expect(page.locator('[data-line]')).toHaveCount(1);
  await expect(page.locator('[data-cms], #cart-preview-data')).toHaveCount(0);
});
