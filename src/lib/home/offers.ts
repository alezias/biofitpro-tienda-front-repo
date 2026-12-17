/**
 * The offers form of Inicio: the number the buyer types goes into the offers message, and the
 * message opens in WhatsApp to the store. Nothing is stored on the site. Pure and browser-safe:
 * the form's script calls it with the settings the page writes into data attributes.
 */
import { whatsappPhone, whatsappTextUrl } from '../checkout/whatsapp';
import { fill } from '../text';

const OFFERS_MIN_DIGITS = 8;
const OFFERS_MAX_DIGITS = 15;

/** Digits, spaces, dashes, parentheses, with an optional leading plus sign. Anything else is refused. */
const PHONE_CHARACTERS = /^\+?[\d\s()-]+$/;

/** The digits of the number the buyer typed, or undefined when it is not 8 to 15 digits. */
export function offersPhone(typed: string): string | undefined {
  const value = typed.trim();
  if (!PHONE_CHARACTERS.test(value)) return undefined;
  const digits = whatsappPhone(value);
  return digits.length >= OFFERS_MIN_DIGITS &&
    digits.length <= OFFERS_MAX_DIGITS
    ? digits
    : undefined;
}

/** The WhatsApp link to the store with the offers message, or undefined when the number is not valid. */
export function offersUrl(
  storePhone: string,
  template: string,
  typed: string,
): string | undefined {
  const phone = offersPhone(typed);
  if (phone === undefined) return undefined;
  return whatsappTextUrl(storePhone, fill(template, { phone }));
}
