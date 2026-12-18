/**
 * Finds color literals in source text: hex colors (#rgb, #rgba, #rrggbb and #rrggbbaa), the color
 * functions (rgb(, rgba(, hsl(, hsla(, hwb(, lab(, lch(, oklab(, oklch(, color( and color-mix() and Tailwind arbitrary values
 * that start with a hash ([#…]). Every color of the site is a token in the theme file, so page code
 * must not contain one: a rebrand then changes one file. This module reads text only, with no Node
 * API, so it stays browser-safe like the rest of src/lib.
 */

/** A color literal in source text: its 1-based line and the text that matched. */
export interface ColorLiteral {
  readonly line: number;
  readonly literal: string;
}

/**
 * One pattern for all the forms, tried left to right. The arbitrary value comes first so that
 * `[#fff]` is reported once, as a whole. A hex color has 3, 4, 6 or 8 digits. It must not follow a
 * letter, a digit or an ampersand (a word, or an HTML entity such as `&#160;`), and it must not be
 * followed by a letter, a digit or a hyphen (`#ffff1`, `#add-to-cart`). An underscore separates
 * the values of an arbitrary class, so it does not count as part of the word on either side. A
 * function name must not follow a letter or a digit; an underscore or a hyphen before it still
 * counts (`[0_1px_rgba(…)]`, `--x:rgb(…)`), which a word boundary would miss after an underscore.
 * The hex digits and the function names ignore case.
 */
const COLOR_LITERAL =
  /\[#[^\]\s"'`]*\]?|(?<![A-Za-z0-9&])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![A-Za-z0-9-])|(?<![A-Za-z0-9])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix|color)\s*\(/gi;

/**
 * The color literals of a text, in reading order. Each line is numbered from 1; a CRLF line
 * ending leaves a carriage return that no pattern matches, so it needs no special case.
 */
export function findColorLiterals(text: string): ColorLiteral[] {
  const found: ColorLiteral[] = [];
  for (const [index, lineText] of text.split('\n').entries()) {
    for (const match of lineText.matchAll(COLOR_LITERAL)) {
      found.push({ line: index + 1, literal: match[0] });
    }
  }
  return found;
}
