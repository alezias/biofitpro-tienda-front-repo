/**
 * Finds color literals in source text: hex colors (#rgb and #rrggbb), the color functions (rgb(,
 * rgba(, hsl(, hsla(, and the newer hwb, lab, lch, oklab and oklch) and Tailwind arbitrary values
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
 * `[#fff]` is reported once, as a whole. A hex color must not be part of a longer word, an HTML
 * entity (`&#160;`) or an anchor that goes on with a hyphen (`#add-to-cart`). The hex digits and
 * the function names ignore case.
 */
const COLOR_LITERAL =
  /\[#[^\]\s"'`]*\]?|(?<![\w&])#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![\w-])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi;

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
