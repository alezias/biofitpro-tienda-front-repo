/**
 * The height cap of the inline search popover while the on-screen keyboard is up. Phones shrink the
 * visual viewport when the keyboard opens and leave the layout viewport, and so `100dvh`, as it was.
 * A cap in `dvh` would then put most of the results under the keyboard. This cap works from the visual
 * viewport instead: the popover starts `POPOVER_TOP_GAP_PX` under the bar and ends
 * `POPOVER_BOTTOM_GAP_PX` above the bottom of what is visible. The result is never taller than the
 * maximum, and never shorter than the floor, which keeps the heading and one result row on screen when
 * the keyboard leaves little room. Everything is in CSS pixels, from the same coordinates as
 * `getBoundingClientRect`, so the function takes plain numbers and a test can stub them.
 */

/** The gap the popover keeps under the field (its top margin). */
export const POPOVER_TOP_GAP_PX = 8;

/** The gap the popover keeps above the bottom of the visible area. */
export const POPOVER_BOTTOM_GAP_PX = 8;

/**
 * The shortest the popover is: its heading and one result row. Below this a popover shows nothing
 * useful, so the floor wins over a smaller visible area.
 */
export const POPOVER_MIN_PX = 132;

/** The part of the layout viewport the visitor sees, as `visualViewport` reports it. */
export interface VisibleArea {
  /** How far the visible area is scrolled from the top of the layout viewport. */
  readonly offsetTop: number;
  /** The visible height, which the keyboard shrinks. */
  readonly height: number;
}

export interface PopoverLimits {
  readonly minPx: number;
  readonly maxPx: number;
}

/**
 * The largest height the popover may have, given the visible area and the bottom edge of the bar
 * above it. The room is what is left between the bar and the bottom of the visible area, less the two
 * gaps. The result is that room, clamped to the limits and rounded down to whole pixels.
 */
export function popoverMaxHeight(
  view: VisibleArea,
  barBottom: number,
  limits: PopoverLimits,
): number {
  const visibleBottom = view.offsetTop + view.height;
  const room =
    visibleBottom - barBottom - POPOVER_TOP_GAP_PX - POPOVER_BOTTOM_GAP_PX;
  return Math.floor(Math.min(limits.maxPx, Math.max(limits.minPx, room)));
}
