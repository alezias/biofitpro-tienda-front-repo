// Back on a phone, with the browser's real back/forward cache. A phone keeps the page it left exactly as it was,
// open menu included, and shows it again on Back. The menu and the search close when the page is left, so the
// restored page is closed, and the cart drawer keeps its state on purpose. The mobile project starts Chromium with
// the cache on; every test first checks that Back really restored the page (`pageshow.persisted`), so none of them
// can pass on a page that was loaded again.
import type { Page } from '@playwright/test';
import { type BackWatch, expect, test } from './support/back-cache';
import { addProduct, cartButton, cartDrawer } from './support/cart';
import {
  cartCopy,
  headerCopy,
  menuLabel,
  navDrawerCopy,
  productWithFlavours,
  searchCopy,
} from './support/content';

interface RestoreLog {
  /** The `persisted` flag of every `pageshow` the page has seen since the recording started. */
  restores?: boolean[];
}

/** Starts recording the `pageshow` events of this page. The log lives with the page, so a restore keeps it. */
async function recordRestores(page: Page): Promise<void> {
  await page.evaluate(() => {
    const log = window as unknown as RestoreLog;
    log.restores = [];
    window.addEventListener('pageshow', (event) => {
      log.restores?.push(event.persisted);
    });
  });
}

/**
 * Goes Back from inside the page, as a visitor's Back button does, and waits until the page that was left is shown
 * again from the cache. `page.goBack()` is not used: it expects a new load and hangs on a restored page. When the
 * browser did not restore the page, the spec fails with the browser's reasons, as soon as it reports them.
 */
async function goBackToCachedPage(page: Page, back: BackWatch): Promise<void> {
  await page.evaluate(() => {
    history.back();
  });
  await expect
    .poll(
      async () => {
        if (back.notRestored.length > 0)
          throw new Error(
            `Back did not restore the page from the cache: ${back.notRestored.join(', ')}`,
          );
        // While the page is still changing, the script cannot run: ask again.
        try {
          return await page.evaluate(
            () => (window as unknown as RestoreLog).restores ?? [],
          );
        } catch {
          return [];
        }
      },
      {
        message:
          'the page was shown again from the back/forward cache (pageshow.persisted)',
      },
    )
    .toEqual([true]);
}

test.describe('Back to a page the browser kept @mobile', () => {
  test('the menu comes back closed and the page is not inert', async ({
    page,
    back,
  }) => {
    const drawer = page.getByRole('dialog', {
      name: navDrawerCopy().ariaDrawer,
    });
    const menu = page.getByRole('button', { name: headerCopy().aria.menu });
    await back.withRetry(async () => {
      await page.goto('/tienda/');
      await recordRestores(page);

      await menu.click();
      await expect(drawer).toBeInViewport();
      await back.quiet();
      await drawer
        .getByRole('link', { name: menuLabel('/contacto/'), exact: true })
        .click();
      await expect(page).toHaveURL('/contacto/');
      await goBackToCachedPage(page, back);

      await expect(page).toHaveURL('/tienda/');
      await expect(drawer).toHaveAttribute('inert', '');
      await expect(drawer).not.toBeInViewport();
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      for (const region of ['header', 'main', 'footer']) {
        await expect(page.locator(`body > ${region}`)).not.toHaveAttribute(
          'inert',
        );
      }
      // The page answers a tap again: the menu opens once more.
      await menu.click();
      await expect(drawer).toBeInViewport();
    });
  });

  test("the header's search comes back closed after a result was opened", async ({
    page,
    back,
  }) => {
    const search = searchCopy();
    const open = page.getByRole('button', { name: search.openLabel });
    const box = page.getByRole('combobox', { name: search.inputLabel });
    const results = page.getByRole('option');
    await back.withRetry(async () => {
      await page.goto('/');
      await recordRestores(page);

      await open.click();
      await box.pressSequentially('proteina');
      await expect(results.first()).toBeVisible();
      await back.quiet();
      await results.first().click();
      await expect(page).toHaveURL(/\/producto\//);
      await goBackToCachedPage(page, back);

      await expect(page).toHaveURL('/');
      await expect(results).toHaveCount(0);
      await expect(box).toBeHidden();
      await expect(open).toHaveAttribute('aria-expanded', 'false');
    });
  });

  test("the Tienda search bar's results come back closed after a result was opened", async ({
    page,
    back,
  }) => {
    const bar = page.getByRole('search');
    const box = bar.getByRole('combobox');
    const results = bar.getByRole('option');
    const popover = bar.locator('[data-search-popover]');
    await back.withRetry(async () => {
      await page.goto('/tienda/');
      await recordRestores(page);

      await box.click();
      await box.pressSequentially('proteina');
      await expect(results.first()).toBeVisible();
      await expect(popover).toBeVisible();
      await back.quiet();
      await results.first().click();
      await expect(page).toHaveURL(/\/producto\//);
      await goBackToCachedPage(page, back);

      await expect(page).toHaveURL('/tienda/');
      await expect(popover).toBeHidden();
      await expect(results).toHaveCount(0);
    });
  });

  test('the cart keeps its state: a sent order is still shown', async ({
    page,
    traffic,
    back,
  }) => {
    const cart = cartCopy();
    const product = productWithFlavours();
    const variant = product.variants[0];
    if (!variant) throw new Error('The product has no variant');
    const drawer = cartDrawer(page);
    await back.withRetry(async () => {
      traffic.whatsapp.length = 0;
      await addProduct(page, product, variant, 0);
      await recordRestores(page);
      await drawer.getByRole('button', { name: cart.checkoutLabel }).click();
      await expect.poll(() => traffic.whatsapp).toHaveLength(1);
      await expect(
        drawer.getByRole('heading', { name: cart.sentTitle }),
      ).toBeVisible();

      await back.quiet();
      await page.goto('/contacto/');
      await goBackToCachedPage(page, back);

      await expect(page).toHaveURL(`/producto/${product.handle}/`);
      await expect(drawer).toBeInViewport();
      await expect(cartButton(page)).toHaveAttribute('aria-expanded', 'true');
      await expect(
        drawer.getByRole('heading', { name: cart.sentTitle }),
      ).toBeVisible();
    });
  });
});
