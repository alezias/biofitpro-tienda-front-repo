/** Fills `{name}` placeholders in copy: fill('Add {title} to cart', { title: 'Tee' }). Safe in client scripts. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** One run of heading text: plain, or emphasized (rendered as an `em` element). */
export interface TextPart {
  readonly text: string;
  readonly emphasis: boolean;
}

/**
 * A word or phrase between single asterisks. Its first and last characters are neither spaces
 * nor asterisks, and it holds no asterisk, so a doubled asterisk never starts a match.
 */
const EMPHASIS = /\*([^*\s](?:[^*]*[^*\s])?)\*/;

/**
 * Splits a heading such as "Encuentra lo que *buscas*" into plain and emphasized runs.
 * A lone asterisk, a pair with spaces inside, or "**" stays plain text, so the parser never
 * drops characters: joining the parts gives the source back, minus the marking asterisks.
 * The result is data, not markup: the caller renders each run as a text node.
 */
export function parseEmphasis(source: string): TextPart[] {
  const parts: TextPart[] = [];
  source.split(EMPHASIS).forEach((text, index) => {
    if (text !== '') {
      parts.push({ text, emphasis: index % 2 === 1 });
    }
  });
  return parts;
}
