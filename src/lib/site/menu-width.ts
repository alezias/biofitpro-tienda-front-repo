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
/** Width of one link beyond its text: its padding, measured at 4 px. */
const ITEM_WIDTH = 4;
/** Width of one letter that is not a capital, a little above the average of the labels measured. */
const LETTER_WIDTH = 8;
/** Width of one capital: they measure 9.6 px on average and up to 10.8 px, so each counts as 11. */
const CAPITAL_WIDTH = 11;
const CAPITAL = /\p{Lu}/u;

/** Estimated width of a label's text. Capitals count wider, so an all-caps menu moves to a wider bar. */
function textWidthOf(label: string): number {
  return [...label].reduce(
    (sum, char) => sum + (CAPITAL.test(char) ? CAPITAL_WIDTH : LETTER_WIDTH),
    0,
  );
}

function fits(count: number, text: number, { room, gap }: Room): boolean {
  const needed = count * ITEM_WIDTH + text + Math.max(count - 1, 0) * gap;
  return needed <= room - SAFETY;
}

/** The narrowest width the labels fit from, or undefined when no width fits them all. */
export function linkWidthOf(labels: readonly string[]): LinkWidth | undefined {
  const text = labels.reduce((sum, label) => sum + textWidthOf(label), 0);
  return LINK_WIDTHS.find((width) =>
    ROOMS[width].every((room) => fits(labels.length, text, room)),
  );
}

/** The publish's message when the menu fits no width: one line per language, so the editor can act on it. */
export function menuTooLongError(): string {
  return LANGUAGES.map((language) => message('menuTooLong', language)).join(
    '\n',
  );
}
