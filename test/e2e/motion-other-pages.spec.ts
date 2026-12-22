// The reveals of the other pages. The product page moves only below its buy box: nothing in the section that holds
// the gallery and the buy box is marked. Tienda's grid cascades: the cards "Ver más" shows move in, with
// the focus left on its button, and a new sort shows the cards it brings in at once, with no move. The
// contact form is never hidden or animated, even when a field takes focus. With reduced motion on, each of these
// pages is shown in full.
import type { Page } from '@playwright/test';
import { productWithFlavours } from './support/content';
import { expect, test } from './support/fixtures';

const MOVED = '[data-motion-move], [data-motion-move="cascade"] > *';

/** How many displayed, marked elements inside `scope` still carry an inline opacity or transform from the reveal. */
function stillHidden(scope: string): (page: Page) => Promise<number> {
  return (page) =>
    page.evaluate(
      ([selector, root]) => {
        const area = document.querySelector(root);
        if (!area) throw new Error(`no ${root} on the page`);
        return [...area.querySelectorAll<HTMLElement>(selector)].filter(
          (el) =>
            el.getClientRects().length > 0 &&
            (el.style.opacity !== '' || el.style.transform !== ''),
        ).length;
      },
      [MOVED, scope] as const,
    );
}

/**
 * Records, in `window.startedCards`, the catalog index of every card of the Tienda grid that a Web Animation
 * starts on. Before any page script runs, so every start is seen.
 */
async function recordCardAnimations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const started: string[] = [];
    Object.assign(window, { startedCards: started });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (
      this: Element,
      ...args: Parameters<Element['animate']>
    ): Animation {
      if (this.matches('[data-listing-grid] > [data-listing-card]'))
        started.push(this.getAttribute('data-index') ?? '');
      return animate.apply(this, args);
    };
  });
}

/** Lets the observers report what is on screen and any reveal start, as they do between two frames. */
function settle(page: Page): Promise<void> {
  return page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(resolve, 0)),
        ),
      ),
  );
}

function startedCards(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { startedCards: string[] }).startedCards,
  );
}

test('the product page marks nothing in the section with its gallery and buy box', async ({
  page,
}) => {
  await page.goto(`/producto/${productWithFlavours().handle}/`);
  const moved = await page.evaluate((selector) => {
    const section = document
      .querySelector('[data-product-order]')
      ?.closest('section');
    if (!section) throw new Error('the product page has no buy box');
    return section.querySelectorAll(selector).length;
  }, MOVED);
  expect(moved).toBe(0);
});

test('Tienda: "Ver más" cascades the cards it shows, and keeps the focus on its button', async ({
  page,
}) => {
  // A tall screen, so the thirteenth card, the first one "Ver más" shows, is on screen once it is shown. A scroll
  // to it would be a jump, and a jump shows what it brings in at once (the fast-scroll rule): the cascade is only
  // seen when the card arrives at the screen's own pace.
  await page.setViewportSize({ width: 1280, height: 2000 });
  await recordCardAnimations(page);
  await page.goto('/tienda/');
  const more = page.getByRole('button', { name: 'Ver más productos' });
  await more.focus();
  await more.press('Enter');
  const card = page.locator('[data-listing-card]').nth(12);
  await expect.poll(() => startedCards(page)).toContain('12');
  await expect.poll(() => card.evaluate((el) => el.style.opacity)).toBe('');
  await expect(more).toBeFocused();
});

test('Tienda: after a sort, "Ver más" animates the cards it shows and reveals none it has not shown', async ({
  page,
}) => {
  // A tall screen: the first page is on screen at once, so its cards have revealed before the sort.
  await page.setViewportSize({ width: 1280, height: 2000 });
  await recordCardAnimations(page);
  await page.goto('/tienda/');
  await expect.poll(() => startedCards(page)).toContain('11');
  await settle(page);
  await page.locator('[data-listing-sort]').selectOption('price-asc');
  // In one task: "Ver más" shows the next page, and the cards it shows that still hold their start state are
  // read before any frame passes.
  const waiting = await page.evaluate(() => {
    document
      .querySelector<HTMLButtonElement>('[data-listing-more] button')
      ?.click();
    return [
      ...document.querySelectorAll<HTMLElement>(
        '[data-listing-grid] > [data-listing-card]',
      ),
    ]
      .filter(
        (el) =>
          getComputedStyle(el).display !== 'none' &&
          el.style.opacity === '0' &&
          el.getAnimations().length === 0 &&
          el.getBoundingClientRect().top < innerHeight,
      )
      .map((el) => el.dataset.index ?? '');
  });
  expect(waiting.length).toBeGreaterThan(0);
  await expect
    .poll(() => startedCards(page))
    .toEqual(expect.arrayContaining(waiting));
  await settle(page);
  // The cards the page has not shown from the first page on keep their start state: nothing reveals in passing.
  const passed = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '[data-listing-grid] > [data-listing-card]',
      ),
    ]
      .filter(
        (el) =>
          getComputedStyle(el).display === 'none' &&
          Number(el.dataset.index) >= 12 &&
          el.style.opacity !== '0',
      )
      .map((el) => el.dataset.index),
  );
  expect(passed).toEqual([]);
});

test('Tienda: a new sort shows the cards it brings in at once, with no animation', async ({
  page,
}) => {
  await recordCardAnimations(page);
  await page.goto('/tienda/');
  // The first row cascades in on load. Once its last card has started and every animation has ended, the page is settled.
  await expect.poll(() => startedCards(page)).toContain('3');
  await page.waitForFunction(() => document.getAnimations().length === 0);
  const before = await startedCards(page);

  await page.locator('[data-listing-sort]').selectOption('price-asc');
  // Every card on screen after the sort is shown, and none of them starts an animation.
  const held = await page.evaluate(
    () =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '[data-listing-grid] > [data-listing-card]',
        ),
      ]
        .filter((el) => el.getClientRects().length > 0)
        .filter((el) => el.style.opacity !== '').length,
  );
  expect(held).toBe(0);
  await settle(page);
  expect(await startedCards(page)).toEqual(before);
});

test('the contact form is never hidden or animated, even when a field takes focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 360 });
  await page.goto('/contacto/');
  const form = page.locator('form[data-contact-form]');
  /** The form's block: its inline style, the animations on it and inside it, and its opacity. */
  const state = (): Promise<{
    style: string | null;
    animations: number;
    opacity: string;
  }> =>
    form.evaluate((element) => {
      const block = element.closest('section');
      if (!block) throw new Error('the form has no block');
      return {
        style: block.getAttribute('style'),
        animations: block.getAnimations({ subtree: true }).length,
        opacity: getComputedStyle(block).opacity,
      };
    });
  // The form is below the screen, and nothing has touched it.
  expect(await state()).toEqual({ style: null, animations: 0, opacity: '1' });
  await page.locator('#contact-message').focus();
  await settle(page);
  expect(await state()).toEqual({ style: null, animations: 0, opacity: '1' });
});

for (const [name, path] of [
  ['Tienda', '/tienda/'],
  ['Nosotros', '/nosotros/'],
  ['Contacto', '/contacto/'],
  ['a product page', `/producto/${productWithFlavours().handle}/`],
] as const) {
  test.describe(`${name} with reduced motion`, () => {
    test.use({ reducedMotion: 'reduce' });

    test('shows every block at once, with nothing held back', async ({
      page,
    }) => {
      await page.goto(path);
      expect(await page.locator(MOVED).count()).toBeGreaterThan(0);
      expect(await stillHidden('body')(page)).toBe(0);
    });
  });
}
