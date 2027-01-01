/** Fills `{name}` placeholders in copy: fill('Add {title} to cart', { title: 'Tee' }). Safe in client scripts. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}

/** One run of heading text: plain, or emphasized (rendered as an `em` element). */
export interface TextPart {
  readonly text: string;
  readonly emphasis: boolean;
}

/**
 * Splits a heading such as "Encuentra lo que *buscas*" into plain and emphasized runs.
 * A lone asterisk, a pair with spaces inside, or "**" stays plain text. In "**a**" the
 * emphasized run is "a" between two plain asterisks, because the match is the inner "*a*".
 * Joining the parts gives the source back, minus the marking asterisks. The result is data,
 * not markup: the caller renders each run as a text node.
 */
export function parseEmphasis(source: string): TextPart[] {
  // A word or phrase between single asterisks. Its first and last characters are neither spaces
  // nor asterisks, and it holds no asterisk. In "**a**" the match is the inner "*a*", so the first
  // and last asterisks stay as text.
  const emphasis = /\*([^*\s](?:[^*]*[^*\s])?)\*/;
  const parts: TextPart[] = [];
  source.split(emphasis).forEach((text, index) => {
    if (text !== '') {
      parts.push({ text, emphasis: index % 2 === 1 });
    }
  });
  return parts;
}

/** A heading as plain text: the emphasized words without their asterisks. */
export function plainHeading(source: string): string {
  return parseEmphasis(source)
    .map((part) => part.text)
    .join('');
}

/**
 * Joins the two ends of a time range such as "9:00 a 17:00" with no-break spaces, so the range
 * wraps as one piece and "17:00" never sits alone on a line. The rest of the text is unchanged.
 */
export function keepTimeRangeTogether(text: string): string {
  return text.replace(
    /(\d{1,2}:\d{2})\s+a\s+(\d{1,2}:\d{2})/g,
    '$1\u00a0a\u00a0$2',
  );
}

/**
 * Escapes text for an HTML attribute value or element text. Client scripts build markup from values
 * that can come from localStorage, so every such value goes through this first.
 */
export function escapeHtml(text: string): string {
  const escapes = new Map([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&#39;'],
  ]);
  return text.replace(/[&<>"']/g, (ch) => escapes.get(ch) ?? ch);
}

/*
 * The type checks for values read from JSON and storage. They live in this file, and not in one of
 * their own, so that the build does not give them a script file that every page would have to request.
 */

export function isText(value: unknown): value is string {
  return typeof value === 'string';
}

/** True for a plain object: not null and not a list. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
