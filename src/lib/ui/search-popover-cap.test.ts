import { describe, expect, it } from 'vitest';
import {
  POPOVER_BOTTOM_GAP_PX,
  POPOVER_MIN_PX,
  POPOVER_TOP_GAP_PX,
  popoverMaxHeight,
} from './search-popover-cap';

const LIMITS = { minPx: POPOVER_MIN_PX, maxPx: 448 };

describe('popoverMaxHeight: the room above the keyboard', () => {
  it('leaves the popover ending POPOVER_BOTTOM_GAP_PX above the visible bottom', () => {
    // Visible 0 to 360, bar bottom at 193: 360 - 193 - 8 - 8 = 151.
    const cap = popoverMaxHeight({ offsetTop: 0, height: 360 }, 193, LIMITS);
    expect(cap).toBe(151);
    const popoverBottom = 193 + POPOVER_TOP_GAP_PX + cap;
    expect(popoverBottom).toBe(360 - POPOVER_BOTTOM_GAP_PX);
  });

  it('counts the visual viewport offset, which moves the visible bottom', () => {
    expect(popoverMaxHeight({ offsetTop: 40, height: 360 }, 193, LIMITS)).toBe(
      191,
    );
  });

  it('is capped at the maximum when the whole layout is visible', () => {
    // No keyboard on a 664 px phone: 664 - 193 - 16 = 455, capped at 448.
    expect(popoverMaxHeight({ offsetTop: 0, height: 664 }, 193, LIMITS)).toBe(
      448,
    );
    expect(popoverMaxHeight({ offsetTop: 0, height: 1000 }, 193, LIMITS)).toBe(
      448,
    );
  });

  it('rounds down to whole pixels', () => {
    expect(
      popoverMaxHeight({ offsetTop: 0, height: 360.6 }, 193.4, LIMITS),
    ).toBe(151);
  });

  it('never goes below the floor, even when the bar is under the keyboard', () => {
    expect(popoverMaxHeight({ offsetTop: 0, height: 360 }, 340, LIMITS)).toBe(
      POPOVER_MIN_PX,
    );
    expect(popoverMaxHeight({ offsetTop: 0, height: 360 }, 500, LIMITS)).toBe(
      POPOVER_MIN_PX,
    );
  });

  it('uses the floor exactly when the room is at the floor', () => {
    // Visible 0 to 360 with the bar bottom at 212: 360 - 212 - 16 = 132, exactly the floor.
    expect(popoverMaxHeight({ offsetTop: 0, height: 360 }, 212, LIMITS)).toBe(
      132,
    );
    expect(popoverMaxHeight({ offsetTop: 0, height: 360 }, 213, LIMITS)).toBe(
      POPOVER_MIN_PX,
    );
  });

  it('takes the limits it is given', () => {
    const tight = { minPx: 100, maxPx: 200 };
    expect(popoverMaxHeight({ offsetTop: 0, height: 1000 }, 193, tight)).toBe(
      200,
    );
    expect(popoverMaxHeight({ offsetTop: 0, height: 250 }, 193, tight)).toBe(
      100,
    );
  });
});
