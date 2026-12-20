/**
 * Texts that look like personal data, which are not sent to the services. A visitor can type a phone
 * number or an email into the search field by mistake, and the search text is the free text the
 * layer sends, so a text with an "@" or with seven or more digits is left out.
 */

/** From this many digits a text counts as a phone number (with or without its separators). */
const PERSONAL_DIGIT_COUNT = 7;

/** True when the text has an "@" (an email) or seven or more digits, counted in any script. */
export function looksPersonal(text: string): boolean {
  if (text.includes('@')) return true;
  return (text.match(/\p{Nd}/gu) ?? []).length >= PERSONAL_DIGIT_COUNT;
}
