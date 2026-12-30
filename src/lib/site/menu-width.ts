/**
 * The width from which the header draws its main links. The links need a row of their own room: the header
 * shows them from the narrowest width whose room fits all of them, and below that width the menu button opens
 * the drawer instead. The room and the gaps are measured in Chromium with the header as it is (see
 * docs/content-model.md, "Links in the menus"); a label's width is estimated from its letters, so a label
 * made of wide letters can run past the margin. Pure: the header and the sitemap pass the labels.
 */
import { message } from '../content-messages';
import { LANGUAGES } from '../content-text';

/** The widths the links can start from, narrowest first. 821 is the nav breakpoint. */
const LINK_WIDTHS = [821, 1024, 1200] as const;

export type LinkWidth = (typeof LINK_WIDTHS)[number];

/** The widest of them: the header draws its links from there when no width fits, and the publish stops. */
export const WIDEST_LINK_WIDTH: LinkWidth = LINK_WIDTHS[2];

/** Room the links have, and the gap between two of them, at one width the links show at. */
interface Room {
  readonly room: number;
  readonly gap: number;
}

/**
 * Each tier's checks: the width its links show at, and the widths from there on whose room is tighter. At
 * 821 px the gap between links grows at 901 px, which leaves less room than at 821 px, so both are checked.
 */
const ROOMS: Record<LinkWidth, readonly Room[]> = {
  821: [
    { room: 386, gap: 12 },
    { room: 442, gap: 28 },
  ],
  1024: [{ room: 549, gap: 28 }],
  1200: [{ room: 725, gap: 28 }],
};

/** Room kept free at the end of the row. */
const SAFETY = 8;
/** Width of one link beyond its letters: its padding and the side bearings of its text. */
const ITEM_WIDTH = 10;
/** Width of one character of a label, a little above the average of the labels measured. */
const LETTER_WIDTH = 8;

function fits(count: number, letters: number, { room, gap }: Room): boolean {
  const needed =
    count * ITEM_WIDTH + letters * LETTER_WIDTH + Math.max(count - 1, 0) * gap;
  return needed <= room - SAFETY;
}

/** The narrowest width the labels fit from, or undefined when no width fits them all. */
export function linkWidthOf(labels: readonly string[]): LinkWidth | undefined {
  const letters = labels.reduce((sum, label) => sum + [...label].length, 0);
  return LINK_WIDTHS.find((width) =>
    ROOMS[width].every((room) => fits(labels.length, letters, room)),
  );
}

/** The publish's message when the menu fits no width: one line per language, so the editor can act on it. */
export function menuTooLongError(): string {
  return LANGUAGES.map((language) => message('menuTooLong', language)).join(
    '\n',
  );
}
