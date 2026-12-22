// The product cards on a 390 px phone: a card with no brand shows the store name in its brand line, and no line of
// text under a card's title runs over two lines, so a card does not grow and leave its neighbour with a gap.
import type { Page } from '@playwright/test';
import { brandFallback, fill, products, storeValues } from './support/content';
import { expect, test } from './support/fixtures';

const MAX_LINES = 2;

/** Every card on the page with its handle, its brand line and the tallest of its text lines in lines of text. */
async function readCards(page: Page): Promise<
  {
    handle: string;
    brandLine: string;
    /** The paragraphs of the card taller than the line limit, with their text. */
    tooTall: string[];
  }[]
> {
  // Line counts depend on the font, so wait for it.
  await page.evaluate(() => document.fonts.ready);
  return page.locator('article[data-handle]').evaluateAll(
    (cards, limit) =>
      cards.map((card) => {
        const paragraphs = [...card.querySelectorAll('p')];
        const tooTall = paragraphs
          .filter((p) => {
            const lineHeight = Number.parseFloat(
              getComputedStyle(p).lineHeight,
            );
            return p.getBoundingClientRect().height > lineHeight * limit + 1;
          })
          .map((p) => p.textContent ?? '');
        return {
          handle: card.getAttribute('data-handle') ?? '',
          // The brand line is the first paragraph of a card, above its title.
          brandLine: (paragraphs[0]?.textContent ?? '').trim(),
          tooTall,
        };
      }),
    MAX_LINES,
  );
}

test.describe('cards on a phone @mobile', () => {
  // Reveals show at once, so the cards are measured in place.
  test.use({ reducedMotion: 'reduce' });

  test('on the combos page every card shows its brand, or the store name when it has none', async ({
    page,
  }) => {
    const byHandle = new Map(products().map((p) => [p.handle, p]));
    const fallback = fill(brandFallback(), { store: storeValues().name });
    await page.goto('/tienda/combos/');

    const cards = await readCards(page);
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      const product = byHandle.get(card.handle);
      if (!product) throw new Error(`No product for the card ${card.handle}`);
      expect(card.brandLine, `the brand line of ${card.handle}`).toBe(
        product.brand || fallback,
      );
    }
  });

  for (const [name, path] of [
    ['Tienda', '/tienda/'],
    ['the combos page', '/tienda/combos/'],
  ] as const) {
    test(`on ${name} no line of text on a card is over ${MAX_LINES} lines`, async ({
      page,
    }) => {
      await page.goto(path);
      const cards = await readCards(page);
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards)
        expect(card.tooTall, `${card.handle} on ${name}`).toEqual([]);
    });
  }
});
