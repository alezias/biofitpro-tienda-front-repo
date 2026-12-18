/**
 * Grid columns for a list of cards whose count comes from content. The classes are written out
 * whole, so Tailwind finds them in this file; a count picks one, never builds one.
 */

/** Columns from the `md` width on, by count. */
const MD = new Map([
  [2, 'md:grid-cols-2'],
  [3, 'md:grid-cols-3'],
  [4, 'md:grid-cols-4'],
]);

/** Columns from the `lg` width on, by count. */
const LG = new Map([
  [2, 'lg:grid-cols-2'],
  [3, 'lg:grid-cols-3'],
  [4, 'lg:grid-cols-4'],
]);

/**
 * How many columns `count` cards take when a row holds at most `max` (2 to 4): one row when they
 * fit, otherwise rows as even as they can be (5 cards with a max of 4 make rows of 3 and 2).
 * Never fewer than 2, so a lone card keeps the width of a card instead of filling the row.
 */
export function rowColumns(count: number, max: number): number {
  const rows = Math.max(1, Math.ceil(count / max));
  return Math.min(max, Math.max(2, Math.ceil(count / rows)));
}

/** The `md` and `lg` column classes for `count` cards, at most `mdMax` and `lgMax` to a row. */
export function columnClasses(
  count: number,
  mdMax: number,
  lgMax: number,
): string {
  return `${MD.get(rowColumns(count, mdMax))} ${LG.get(rowColumns(count, lgMax))}`;
}
