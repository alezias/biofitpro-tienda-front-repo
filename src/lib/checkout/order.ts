/**
 * The order reference and the WhatsApp hand-off of an order. Browser-safe: the client scripts of the
 * cart drawer and the product page call it with the settings that the layout writes into <body>.
 */

import { type LastOrder, placeOrder } from '../cart';
import type { CartLine } from '../commerce/types';
import type { WhatsAppBrowserSettings } from '../settings';
import {
  cartCheckoutUrl,
  orderStatusMessage,
  whatsappPhone,
  whatsappTextUrl,
} from './whatsapp';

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

/**
 * The reference of an order: PREFIX-MMDD-XXXX, the store's prefix, the month and day of `date` and
 * four random characters. With no prefix it starts at the month and day.
 */
export function orderRef(
  date: Date,
  random: RandomBytes = browserRandomBytes,
  prefix = '',
): string {
  const suffix = Array.from(random(ORDER_REF_SUFFIX_LENGTH), (byte) =>
    ORDER_REF_ALPHABET.charAt(byte % ORDER_REF_ALPHABET.length),
  ).join('');
  const day = `${twoDigits(date.getMonth() + 1)}${twoDigits(date.getDate())}`;
  return `${prefix ? `${prefix}-` : ''}${day}-${suffix}`;
}

/** A new order of these lines: its reference and the WhatsApp link with the full message. Saves nothing. */
export function newWhatsAppOrder(
  lines: CartLine[],
  whatsapp: WhatsAppBrowserSettings,
  now: number = Date.now(),
  random: RandomBytes = browserRandomBytes,
): { ref: string; url: string } {
  const ref = orderRef(new Date(now), random, whatsapp.orderPrefix);
  return { ref, url: cartCheckoutUrl(lines, whatsapp, ref) };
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
  const order = newWhatsAppOrder(lines, whatsapp, now, random);
  placeOrder(lines, order.ref, now);
  return order;
}

/**
 * The link of the sent panel: WhatsApp with a saved order's own full message and reference, to send
 * the order that was just placed.
 */
export function placedOrderUrl(
  order: LastOrder,
  whatsapp: WhatsAppBrowserSettings,
): string {
  return cartCheckoutUrl(order.lines, whatsapp, order.ref);
}

/**
 * The link of an order in the footer list: WhatsApp with a message that asks about that order and says
 * it is not a new one. Throws the missing-number message when the store has no number.
 */
export function orderStatusUrl(
  order: LastOrder,
  whatsapp: WhatsAppBrowserSettings,
): string {
  if (!whatsappPhone(whatsapp.phone))
    throw new Error(whatsapp.missingPhoneMessage);
  return whatsappTextUrl(whatsapp.phone, orderStatusMessage(order, whatsapp));
}

/**
 * Which saved-order link the cart opens: `sent` is the sent panel, which sends the order again in
 * full; `listed` is a row of the earlier orders, which only asks about its order.
 */
export type OrderLinkKind = 'sent' | 'listed';

/** The link of a saved order for the given kind: the full message, or the status message. */
export function orderLinkFor(
  kind: OrderLinkKind,
  order: LastOrder,
  whatsapp: WhatsAppBrowserSettings,
): string {
  return kind === 'sent'
    ? placedOrderUrl(order, whatsapp)
    : orderStatusUrl(order, whatsapp);
}
