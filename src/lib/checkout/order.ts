/**
 * The order reference and the WhatsApp hand-off of a cart order. Browser-safe: the cart drawer's
 * client script calls it with the settings that the layout writes into <body>.
 */

import { type LastOrder, placeOrder } from '../cart';
import type { CartLine } from '../commerce/types';
import type { WhatsAppBrowserSettings } from '../settings';
import { cartCheckoutUrl } from './whatsapp';

/**
 * The characters of the reference suffix: capital letters and digits without 0, O, 1 and I, which
 * look alike when read out loud or typed from a message. 32 characters, so a byte maps to one with
 * no bias.
 */
export const ORDER_REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** How many characters of the reference come from the random source. */
const ORDER_REF_SUFFIX_LENGTH = 4;

/** A source of random bytes: gives `length` numbers from 0 to 255. */
export type RandomBytes = (length: number) => ArrayLike<number>;

/** The browser's own random source. */
export const browserRandomBytes: RandomBytes = (length) =>
  crypto.getRandomValues(new Uint8Array(length));

const twoDigits = (n: number): string => String(n).padStart(2, '0');

/** The reference of an order: BF-MMDD-XXXX, the month and day of `date` and four random characters. */
export function orderRef(
  date: Date,
  random: RandomBytes = browserRandomBytes,
): string {
  const suffix = Array.from(random(ORDER_REF_SUFFIX_LENGTH), (byte) =>
    ORDER_REF_ALPHABET.charAt(byte % ORDER_REF_ALPHABET.length),
  ).join('');
  return `BF-${twoDigits(date.getMonth() + 1)}${twoDigits(date.getDate())}-${suffix}`;
}

/**
 * Hands the cart over to WhatsApp: gives it a reference, builds the link, then saves the order and
 * empties the cart. The link is built first, so when it fails (no store number) nothing is saved
 * or cleared and the error reaches the caller.
 */
export function placeWhatsAppOrder(
  lines: CartLine[],
  whatsapp: WhatsAppBrowserSettings,
  now: number = Date.now(),
  random: RandomBytes = browserRandomBytes,
): { ref: string; url: string } {
  const ref = orderRef(new Date(now), random);
  const url = cartCheckoutUrl(lines, whatsapp, ref);
  placeOrder(lines, ref, now);
  return { ref, url };
}

/** The link that reopens WhatsApp with a saved order's own message and reference. */
export function lastOrderUrl(
  order: LastOrder,
  whatsapp: WhatsAppBrowserSettings,
): string {
  return cartCheckoutUrl(order.lines, whatsapp, order.ref);
}
