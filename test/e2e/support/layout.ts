// Layout measurements that do not depend on timing. A page that has just loaded may still be settling (fonts, images),
// so a spec that measures a rectangle waits until the rectangle has stopped moving.
import type { Locator } from '@playwright/test';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How many frames in a row the rectangle must stay the same before it counts as settled. */
const STABLE_FRAMES = 3;

/**
 * The element's box on the screen once it has stayed the same for a few frames; fails when it is not displayed.
 * An animation of the element or of a block around it has to end first: one that waits for its turn looks still.
 */
export async function settledBox(locator: Locator): Promise<Box> {
  return locator.evaluate((element, frames) => {
    return new Promise<Box>((resolve) => {
      let last = '';
      let same = 0;
      const read = (): void => {
        const rect = element.getBoundingClientRect();
        const key = [rect.x, rect.y, rect.width, rect.height].join(',');
        const moving = document.getAnimations().some((animation) => {
          const effect = animation.effect;
          return (
            effect instanceof KeyframeEffect && effect.target?.contains(element)
          );
        });
        same = key === last && !moving ? same + 1 : 0;
        last = key;
        if (same >= frames)
          resolve({
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          });
        else requestAnimationFrame(read);
      };
      read();
    });
  }, STABLE_FRAMES);
}

/** The box of the first line of the element's text, once the element has settled; fails when it has no text. */
export async function firstLineBox(locator: Locator): Promise<Box> {
  await settledBox(locator);
  return locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const [line] = range.getClientRects();
    if (!line) throw new Error('the element has no line of text');
    return { x: line.x, y: line.y, width: line.width, height: line.height };
  });
}
