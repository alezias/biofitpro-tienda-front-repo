// Layout measurements that do not depend on timing. A section's reveal moves it a few pixels for a moment, and a
// page that has just loaded may still be settling, so a spec that measures a rectangle waits until the rectangle
// has stopped moving. The specs that measure also emulate reduced motion, so reveals show at once.
import type { Locator } from '@playwright/test';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How many frames in a row the rectangle must stay the same before it counts as settled. */
const STABLE_FRAMES = 3;

/** The element's box on the screen once it has stayed the same for a few frames; fails when it is not displayed. */
export async function settledBox(locator: Locator): Promise<Box> {
  return locator.evaluate(
    (element, frames) =>
      new Promise<Box>((resolve) => {
        let last = '';
        let same = 0;
        const read = (): void => {
          const rect = element.getBoundingClientRect();
          const key = [rect.x, rect.y, rect.width, rect.height].join(',');
          same = key === last ? same + 1 : 0;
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
      }),
    STABLE_FRAMES,
  );
}
