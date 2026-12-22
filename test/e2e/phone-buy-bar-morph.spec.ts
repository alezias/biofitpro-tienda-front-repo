// The compact buy bar's morph on a phone. While the bar is stuck to the bottom of the screen it is one row with a round
// WhatsApp button; when the page scrolls to the bar's own place the button grows into the full "Pedir por WhatsApp"
// button on its own row, and scrolling back reverses it. These specs read the copy of the site built with the compact bar
// (tooling/e2e-compact-bar-site.ts). They check that nothing below the bar moves, that a scroll of one pixel at a time
// never makes the state flicker, that both buttons work at every moment, that focus and the accessible name stay, and
// that the page shifts nothing across a whole scroll. Nothing here waits a fixed time: a state is awaited, and a
// position is read once the page has stopped moving.
import type { Locator, Page } from '@playwright/test';
import { cartDrawer, expectCartOpen } from './support/cart';
import {
  cartCopy,
  ownWhatsAppPhone,
  productPageCopy,
  productWithFlavours,
  storePhone,
} from './support/content';
import { expect, test } from './support/fixtures';
import { settledBox } from './support/layout';
import { COMPACT_ORIGIN } from './support/sites';

const PRODUCT_URL = `/producto/${productWithFlavours().handle}/`;

const bar = (page: Page): Locator =>
  page.locator('[data-product-bar="compact"]');
const addButton = (page: Page): Locator =>
  bar(page).getByRole('button', { name: productPageCopy().addToCart });
const whatsappLink = (page: Page): Locator =>
  bar(page).getByRole('link', {
    name: productPageCopy().orderWhatsapp,
    exact: true,
  });

/** Scrolls the window to `y` and waits two frames, so the observers and the stylesheet have had their turn. */
async function scrollTo(page: Page, y: number): Promise<void> {
  await page.evaluate(
    (top) =>
      new Promise<void>((resolve) => {
        window.scrollTo(0, top);
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
    y,
  );
}

/** The scroll position at which the marker, and so the stuck bar's own place, reaches the bottom of the screen. */
const triggerY = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const marker = document.querySelector('[data-bar-marker]');
    if (!marker) throw new Error('the page has no marker');
    return Math.round(
      marker.getBoundingClientRect().top + window.scrollY - window.innerHeight,
    );
  });

/** Where the page's own content ends below the bar, in page coordinates: nothing under the bar may move it. */
const belowTheBar = (page: Page): Promise<{ height: number; footer: number }> =>
  page.evaluate(() => {
    const footer = document.querySelector('footer');
    return {
      height: document.documentElement.scrollHeight,
      footer: (footer?.getBoundingClientRect().top ?? 0) + window.scrollY,
    };
  });

/** What a visitor could do in the frames just after a scroll: whether a click at the middle of each button lands on it. */
interface Probe {
  /** Animations running on the bar and its parts: more than none while a move is under way. */
  running: number;
  whatsappHit: boolean;
  addHit: boolean;
}

/**
 * Scrolls to `y`, waits frame by frame until the bar has the state and both buttons are on the screen (going back, the
 * WhatsApp button slides in from below it), and reads the probe in the same page task, so it sees the move as it runs
 * and not after a slow round trip to the test. Gives up after 60 frames. `running` counts the Web Animations that
 * Motion started; the stylesheet's own instant transitions under reduced motion are not moves.
 */
function scrollAndProbe(page: Page, y: number, state: string): Promise<Probe> {
  return page.evaluate(
    ([top, wanted]) =>
      new Promise<Probe>((resolve, reject) => {
        window.scrollTo(0, Number(top));
        let frames = 0;
        const look = (): void => {
          const bar = document.querySelector(
            '[data-product-bar="compact"]',
          ) as HTMLElement | null;
          const onScreen = (selector: string): boolean => {
            const rect = bar?.querySelector(selector)?.getBoundingClientRect();
            return rect !== undefined && rect.y + rect.height / 2 < innerHeight;
          };
          if (
            bar?.dataset.barState !== wanted ||
            !onScreen('[data-order-whatsapp] a') ||
            !onScreen('[data-add-to-cart] button')
          ) {
            frames += 1;
            if (frames > 60)
              reject(new Error(`the bar never reached the ${wanted} state`));
            else requestAnimationFrame(look);
            return;
          }
          const hits = (selector: string): boolean => {
            const element = bar.querySelector(selector);
            if (!element) return false;
            const rect = element.getBoundingClientRect();
            const hit = document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2,
            );
            return hit !== null && element.contains(hit);
          };
          resolve({
            running: bar
              .getAnimations({ subtree: true })
              .filter(
                (animation) =>
                  !(animation instanceof CSSTransition) &&
                  !(animation instanceof CSSAnimation) &&
                  animation.playState === 'running',
              ).length,
            whatsappHit: hits('[data-order-whatsapp] a'),
            addHit: hits('[data-add-to-cart] button'),
          });
        };
        requestAnimationFrame(look);
      }),
    [y, state] as const,
  );
}

const stateOf = (page: Page): Promise<string | null> =>
  bar(page).getAttribute('data-bar-state');

test.describe('the compact buy bar morphs as the page scrolls @mobile', () => {
  test.use({ baseURL: COMPACT_ORIGIN });

  test.describe('with reduced motion, so the switch is instant', () => {
    test.use({ reducedMotion: 'reduce' });

    test('the round button grows into the labeled one and nothing below the bar moves', async ({
      page,
    }) => {
      await page.goto(PRODUCT_URL);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      const before = await belowTheBar(page);
      const row = await settledBox(addButton(page));
      const round = await settledBox(whatsappLink(page));
      // Stuck: the WhatsApp button is a round 48 px control on the row of the add button.
      expect(round.width).toBeCloseTo(48, 0);
      expect(round.height).toBeCloseTo(48, 0);
      expect(Math.abs(round.y - row.y)).toBeLessThanOrEqual(2);
      expect(round.x).toBeGreaterThan(row.x + row.width);
      await expect(bar(page).locator('[data-bar-label]')).toBeHidden();

      await scrollTo(page, (await triggerY(page)) + 40);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'settled');
      const add = await settledBox(addButton(page));
      const full = await settledBox(whatsappLink(page));
      // Settled: the WhatsApp button has its own row, as wide as the bar's content, and the add button took the space.
      expect(full.width).toBeGreaterThan(300);
      expect(full.y).toBeGreaterThanOrEqual(add.y + add.height);
      expect(add.width).toBeGreaterThan(row.width);
      await expect(bar(page).locator('[data-bar-label]')).toBeVisible();
      await expect(bar(page).locator('[data-bar-backdrop]')).toHaveCSS(
        'opacity',
        '0',
      );
      // Nothing moved below the bar, and the page is as tall as it was.
      expect(await belowTheBar(page)).toEqual(before);
    });

    test('switches at once: not one animation runs on the bar when the state changes', async ({
      page,
    }) => {
      await page.goto(PRODUCT_URL);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      // Read in the frame in which the state changes, so a move that had started would still be running.
      const down = await scrollAndProbe(
        page,
        (await triggerY(page)) + 40,
        'settled',
      );
      expect(down.running).toBe(0);
      const up = await scrollAndProbe(page, 0, 'stuck');
      expect(up.running).toBe(0);
    });

    test('keeps the accessible name "Pedir por WhatsApp" in both states', async ({
      page,
    }) => {
      await page.goto(PRODUCT_URL);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      await expect(whatsappLink(page)).toBeVisible();
      await scrollTo(page, (await triggerY(page)) + 40);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'settled');
      await expect(whatsappLink(page)).toBeVisible();
      await expect(whatsappLink(page)).toContainText(
        productPageCopy().orderWhatsapp,
      );
    });
  });

  test('a scroll of one pixel at a time across the trigger changes the state once each way', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    const trigger = await triggerY(page);
    const changes: string[] = [];
    let last = await stateOf(page);
    const visit = async (y: number): Promise<void> => {
      await scrollTo(page, y);
      const now = await stateOf(page);
      if (now !== last) changes.push(`${y}:${now}`);
      last = now;
    };
    for (let y = Math.max(0, trigger - 30); y <= trigger + 30; y += 1)
      await visit(y);
    for (let y = trigger + 30; y >= Math.max(0, trigger - 30); y -= 1)
      await visit(y);
    // One change down and one back, each at one position: no flicker around the trigger.
    expect(changes.map((change) => change.split(':')[1])).toEqual([
      'settled',
      'stuck',
    ]);
  });

  test('keeps focus on the WhatsApp link through the morph, down and back', async ({
    page,
  }) => {
    await page.goto(PRODUCT_URL);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    await whatsappLink(page).focus();
    await expect(whatsappLink(page)).toBeFocused();
    await scrollTo(page, (await triggerY(page)) + 40);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'settled');
    await expect(whatsappLink(page)).toBeFocused();
    await scrollTo(page, 0);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    await expect(whatsappLink(page)).toBeFocused();
  });

  test('both buttons work while the bar is stuck, while it moves and once it has settled', async ({
    page,
    traffic,
  }) => {
    const copy = productPageCopy();
    await page.goto(PRODUCT_URL);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    const stuck = await scrollAndProbe(page, 0, 'stuck');
    expect([stuck.whatsappHit, stuck.addHit]).toEqual([true, true]);

    // Across the trigger, while the move is running, a click at the middle of either button still reaches it.
    const trigger = await triggerY(page);
    const growing = await scrollAndProbe(page, trigger + 40, 'settled');
    expect(growing.running).toBeGreaterThan(0);
    expect([growing.whatsappHit, growing.addHit]).toEqual([true, true]);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'settled');

    // Settled, the add button adds.
    await bar(page).getByRole('button', { name: copy.addToCart }).click();
    await expectCartOpen(page);
    await cartDrawer(page)
      .getByRole('button', { name: cartCopy().ariaClose })
      .click();

    // Going back from just above the trigger, the same: the label fades, the bar moves, and both buttons stay under the finger.
    const going = await scrollAndProbe(page, trigger - 3, 'stuck');
    expect(going.running).toBeGreaterThan(0);
    expect([going.whatsappHit, going.addHit]).toEqual([true, true]);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');

    // The link opens the chat of the store's number (the fixture records the request and never sends it).
    await whatsappLink(page).click();
    await expect.poll(() => traffic.whatsapp).toHaveLength(1);
    const link = new URL(traffic.whatsapp[0] ?? '');
    expect(link.host).toBe('wa.me');
    expect(link.pathname).toBe(`/${ownWhatsAppPhone() || storePhone()}`);
  });

  test.describe('at 390 × 844', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('shifts nothing across a full scroll down and back', async ({
      page,
    }) => {
      await page.addInitScript(() => {
        const shifts: number[] = [];
        (window as unknown as { shifts: number[] }).shifts = shifts;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & {
              value: number;
              hadRecentInput: boolean;
            };
            if (!shift.hadRecentInput) shifts.push(shift.value);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(PRODUCT_URL);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      const total = await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
      );
      for (let y = 0; y <= total; y += 25) await scrollTo(page, y);
      for (let y = total; y >= 0; y -= 25) await scrollTo(page, y);
      // Let every move that was started end, then read what the browser counted.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.effect?.getComputedTiming().iterations !== Infinity,
            )
            .map((animation) => animation.finished.catch(() => undefined)),
        ),
      );
      expect(
        await page.evaluate(
          () => (window as unknown as { shifts: number[] }).shifts,
        ),
      ).toEqual([]);
    });

    test('never widens the page sideways while the bar moves, either way', async ({
      page,
    }) => {
      await page.goto(PRODUCT_URL);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      const trigger = await triggerY(page);
      // Frame by frame, from the scroll until the bar's animations have ended, the widest the page got.
      const widest = (y: number): Promise<number> =>
        page.evaluate(
          (top) =>
            new Promise<number>((resolve) => {
              const bar = document.querySelector('[data-product-bar]');
              let most = document.documentElement.scrollWidth;
              window.scrollTo(0, top);
              let started = false;
              const frame = (): void => {
                most = Math.max(most, document.documentElement.scrollWidth);
                const running = bar?.getAnimations({ subtree: true }).length;
                if (running) started = true;
                if (started && !running) resolve(most);
                else requestAnimationFrame(frame);
              };
              requestAnimationFrame(frame);
            }),
          y,
        );
      expect(await widest(trigger + 40)).toBeLessThanOrEqual(390);
      expect(await widest(0)).toBeLessThanOrEqual(390);
    });

    test('ends the move in the settled layout, and in the compact one on the way back', async ({
      page,
    }) => {
      await page.goto(PRODUCT_URL);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      await scrollTo(page, (await triggerY(page)) + 40);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'settled');
      // settledBox waits for the move to end.
      const full = await settledBox(whatsappLink(page));
      expect(full.width).toBeGreaterThan(300);
      await expect(bar(page).locator('[data-bar-label]')).toHaveCSS(
        'opacity',
        '1',
      );
      await scrollTo(page, 0);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      const round = await settledBox(whatsappLink(page));
      expect(round.width).toBeCloseTo(48, 0);
      await expect(bar(page).locator('[data-bar-backdrop]')).toHaveCSS(
        'opacity',
        '1',
      );
    });
  });

  test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('shows the labeled layout', async ({ page }) => {
      await page.goto(PRODUCT_URL);
      // No script runs, so the boxes are read by the browser's own protocol and not by a script in the page.
      const add = await addButton(page).boundingBox();
      const link = await whatsappLink(page).boundingBox();
      if (!add || !link) throw new Error('the bar is not displayed');
      expect(link.width).toBeGreaterThan(300);
      expect(link.y).toBeGreaterThanOrEqual(add.y + add.height);
      await expect(whatsappLink(page)).toContainText(
        productPageCopy().orderWhatsapp,
      );
    });
  });
});
