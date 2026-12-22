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

/**
 * The scroll position at which the marker, and so the stuck bar's own place, reaches the bottom of the screen. Read once
 * the page's reveals have ended: a section that is still sliding in moves the marker a few pixels.
 */
const triggerY = (page: Page): Promise<number> =>
  page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations !== Infinity,
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    );
    const marker = document.querySelector('[data-bar-marker]');
    if (!marker) throw new Error('the page has no marker');
    return Math.round(
      marker.getBoundingClientRect().top + window.scrollY - window.innerHeight,
    );
  });

/** Waits for the web fonts and two more frames: a late font can rewrap a heading and move everything under it. */
const fontsSettled = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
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

/**
 * Scrolls to `y`, waits frame by frame until the bar has the state, and counts the Web Animations that Motion started
 * on the bar, in the same page task: a switch that is instant has none. The stylesheet's own instant transitions under
 * reduced motion are not moves. Gives up after 60 frames.
 */
function runningWhenState(
  page: Page,
  y: number,
  state: string,
): Promise<number> {
  return page.evaluate(
    ([top, wanted]) =>
      new Promise<number>((resolve, reject) => {
        window.scrollTo(0, Number(top));
        let frames = 0;
        const look = (): void => {
          const bar = document.querySelector(
            '[data-product-bar="compact"]',
          ) as HTMLElement | null;
          if (bar?.dataset.barState !== wanted) {
            frames += 1;
            if (frames > 60)
              reject(new Error(`the bar never reached the ${wanted} state`));
            else requestAnimationFrame(look);
            return;
          }
          resolve(
            bar
              .getAnimations({ subtree: true })
              .filter(
                (animation) =>
                  !(animation instanceof CSSTransition) &&
                  !(animation instanceof CSSAnimation) &&
                  animation.playState === 'running',
              ).length,
          );
        };
        requestAnimationFrame(look);
      }),
    [y, state] as const,
  );
}

/** What a visitor's finger would reach at one moment of a move. */
interface Sample {
  /** How far through its animation each held move is, 0 to 1. */
  at: number;
  /** A tap at the middle of the add button lands on it. */
  addCentre: boolean;
  /** Some point of the WhatsApp button that is on the screen and not under the add button lands on the link; null when no such point exists. */
  whatsapp: boolean | null;
  /** In the part where the two buttons overlap, a tap lands on the add button; null when they do not overlap. */
  overlap: boolean | null;
}

/** Held animations: made once by `holdAnimations`, read by `scrollAndSample`. */
declare global {
  interface Window {
    __hold: boolean;
    __held: Animation[];
  }
}

/**
 * Makes every Web Animation that starts while `window.__hold` is set start paused and be listed in `window.__held`, so
 * a spec can put each move at any moment of its course and look at the page there, whatever the speed of the machine.
 */
async function holdAnimations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__hold = false;
    window.__held = [];
    const original = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, ...args) {
      const animation = original.apply(this, args);
      if (window.__hold) {
        animation.pause();
        window.__held.push(animation);
      }
      return animation;
    };
  });
}

const AT = [0, 0.02, 0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1];

/**
 * Scrolls to `y` with the animations held, lets the bar reach the state (going back, the label's fade is let finish: it
 * comes before the move), then puts every move at each of the moments in AT and looks at what a finger would reach, and
 * finally lets everything finish. The page is not timed by the machine: each moment is set, not waited for.
 */
function scrollAndSample(
  page: Page,
  y: number,
  state: string,
): Promise<Sample[]> {
  return page.evaluate(
    ([top, wanted, moments]) =>
      new Promise<Sample[]>((resolve, reject) => {
        const bar = document.querySelector(
          '[data-product-bar="compact"]',
        ) as HTMLElement;
        const add = bar.querySelector('[data-add-to-cart] button') as Element;
        const link = bar.querySelector('[data-order-whatsapp] a') as Element;
        const label = bar.querySelector('[data-bar-label]');
        window.__held = [];
        window.__hold = true;
        window.scrollTo(0, Number(top));
        let frames = 0;
        const look = (): void => {
          // The fade of the label comes before the move back: let it finish, and the move starts held.
          for (const held of window.__held)
            if (
              (held.effect as KeyframeEffect | null)?.target === label &&
              bar.dataset.barState !== wanted
            )
              held.finish();
          const moving = window.__held.filter(
            (held) => (held.effect as KeyframeEffect | null)?.target !== label,
          );
          if (bar.dataset.barState !== wanted || moving.length === 0) {
            frames += 1;
            if (frames > 120)
              reject(new Error(`the bar never started to move to ${wanted}`));
            else requestAnimationFrame(look);
            return;
          }
          const samples: Sample[] = [];
          for (const at of moments as number[]) {
            for (const held of window.__held) {
              const end = Number(held.effect?.getComputedTiming().endTime);
              held.currentTime = at * end;
            }
            const rect = (element: Element): DOMRect =>
              element.getBoundingClientRect();
            const hits = (x: number, yy: number, target: Element): boolean => {
              const hit = document.elementFromPoint(x, yy);
              return hit !== null && target.contains(hit);
            };
            const a = rect(add);
            const w = rect(link);
            const onScreen = (r: DOMRect, x: number, yy: number): boolean =>
              x > r.x &&
              x < r.right &&
              yy > r.y &&
              yy < r.bottom &&
              yy < innerHeight &&
              x < innerWidth;
            let whatsapp: boolean | null = null;
            // Along the middle line of the pill, between its round ends (a point in a corner of the rectangle is outside
            // the pill, and a tap there reaches whatever is behind it).
            const middle = w.y + w.height / 2;
            const radius = w.height / 2;
            const xs =
              w.width > w.height
                ? [0, 1, 2, 3, 4, 5, 6].map(
                    (i) => w.x + radius + ((w.width - w.height) * i) / 6,
                  )
                : [w.x + w.width / 2];
            for (const x of xs) {
              if (!onScreen(w, x, middle) || onScreen(a, x, middle)) continue;
              const ok = hits(x, middle, link);
              whatsapp = whatsapp === null ? ok : whatsapp && ok;
            }
            const left = Math.max(a.x, w.x);
            const right = Math.min(a.right, w.right);
            const top2 = Math.max(a.y, w.y);
            const bottom = Math.min(a.bottom, w.bottom, innerHeight);
            const overlap =
              right - left > 2 && bottom - top2 > 2
                ? hits((left + right) / 2, (top2 + bottom) / 2, add)
                : null;
            samples.push({
              at,
              addCentre: hits(a.x + a.width / 2, a.y + a.height / 2, add),
              whatsapp,
              overlap,
            });
          }
          window.__hold = false;
          for (const held of window.__held) held.finish();
          resolve(samples);
        };
        requestAnimationFrame(look);
      }),
    [y, state, AT] as const,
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
      await fontsSettled(page);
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
      expect(
        await runningWhenState(page, (await triggerY(page)) + 40, 'settled'),
      ).toBe(0);
      expect(await runningWhenState(page, 0, 'stuck')).toBe(0);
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

  test.describe('the buttons while the bar moves', () => {
    /** Every moment of every move is set and looked at, so the result does not depend on how fast the machine is. */
    const expectBothReachable = (samples: Sample[]): void => {
      expect(samples.map((sample) => sample.at)).toEqual(AT);
      // The add button is always under a tap at its middle, and wins the overlap with the WhatsApp button.
      expect(samples.map((sample) => sample.addCentre)).toEqual(
        AT.map(() => true),
      );
      expect(samples.filter((sample) => sample.overlap === false)).toEqual([]);
      // The part of the WhatsApp button that is on the screen and not under the add button always reaches the link,
      // and there is such a part at the end of the move and for most of it.
      expect(samples.filter((sample) => sample.whatsapp === false)).toEqual([]);
      expect(samples.at(-1)?.whatsapp).toBe(true);
      expect(
        samples.filter((sample) => sample.whatsapp === true).length,
      ).toBeGreaterThanOrEqual(5);
    };

    test('both buttons are reachable at every moment while the bar grows', async ({
      page,
    }) => {
      await holdAnimations(page);
      await page.goto(PRODUCT_URL);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
      // Far enough past the trigger that the settled bar's second row is on the screen too.
      const samples = await scrollAndSample(
        page,
        (await triggerY(page)) + 120,
        'settled',
      );
      expectBothReachable(samples);
      // The buttons overlap for a while, and there the add button is the one on top.
      expect(
        samples.filter((sample) => sample.overlap === true).length,
      ).toBeGreaterThan(0);
    });

    test('both buttons are reachable at every moment while the bar goes back', async ({
      page,
    }) => {
      await holdAnimations(page);
      await page.goto(PRODUCT_URL);
      const trigger = await triggerY(page);
      await scrollTo(page, trigger + 40);
      await expect(bar(page)).toHaveAttribute('data-bar-state', 'settled');
      // Let the growing move end, and read the trigger again: a section that was still sliding in when the page opened
      // moved the marker by a few pixels, and the way back must start from just above where it really is.
      await settledBox(whatsappLink(page));
      expectBothReachable(
        await scrollAndSample(page, (await triggerY(page)) - 3, 'stuck'),
      );
    });
  });

  test('both buttons work: the add button adds from the settled bar and the link opens the chat', async ({
    page,
    traffic,
  }) => {
    const copy = productPageCopy();
    await page.goto(PRODUCT_URL);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'stuck');
    await scrollTo(page, (await triggerY(page)) + 40);
    await expect(bar(page)).toHaveAttribute('data-bar-state', 'settled');
    await bar(page).getByRole('button', { name: copy.addToCart }).click();
    await expectCartOpen(page);
    await cartDrawer(page)
      .getByRole('button', { name: cartCopy().ariaClose })
      .click();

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
      // Count only what the scroll and the morph shift, not the page's own loading.
      await fontsSettled(page);
      await page.evaluate(() => {
        (window as unknown as { shifts: number[] }).shifts.length = 0;
      });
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
