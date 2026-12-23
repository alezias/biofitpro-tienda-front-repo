/**
 * Finds literal text sizes in source text: Tailwind arbitrary sizes (a value that starts with a
 * digit, a dot, clamp( or calc(), the Tailwind scale names (text-xs, text-sm, text-base, text-lg,
 * text-xl, text-2xl …) and font-size declarations that do not read a token (font-size: var(…) is
 * fine). Every text size of the site is a token in the theme file, so page code must not contain
 * one: a change of one token then changes that text everywhere. This module reads text only, with
 * no Node API, so it stays browser-safe like the rest of src/lib.
 */

/** A text size literal in source text: its 1-based line and the text that matched. */
export interface TextSizeLiteral {
  readonly line: number;
  readonly literal: string;
}

/**
 * One pattern for all the forms, tried left to right. An arbitrary size must start its value with
 * a digit, a dot, clamp( or calc(, so a token such as [var(--x)] and a color such as [#fff] are not
 * sizes. A class name must not follow a letter, a digit or a hyphen, so `context-sm` is not
 * matched, while `md:text-sm` is. A font-size declaration counts when its value is not a var(…)
 * token. The names ignore case.
 */
const TEXT_SIZE_LITERAL =
  /(?<![A-Za-z0-9-])text-\[(?:\d|\.\d|clamp\(|calc\()[^\]\s"'`]*\]|(?<![A-Za-z0-9-])text-(?:xs|sm|base|lg|xl|[2-9]xl)(?![A-Za-z0-9-])|(?<![A-Za-z0-9-])font-size(?=\s*:(?!\s*var\())|(?<![A-Za-z0-9])fontSize(?=\s*:(?!\s*var\())/gi;

/**
 * The text size literals of a text, in reading order. Each line is numbered from 1; a CRLF line
 * ending leaves a carriage return that no pattern matches, so it needs no special case.
 */
export function findTextSizeLiterals(text: string): TextSizeLiteral[] {
  const found: TextSizeLiteral[] = [];
  for (const [index, lineText] of text.split('\n').entries()) {
    for (const match of lineText.matchAll(TEXT_SIZE_LITERAL)) {
      found.push({ line: index + 1, literal: match[0] });
    }
  }
  return found;
}
