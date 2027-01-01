/**
 * WhatsApp checkout: turns the cart into a wa.me link with the order prefilled.
 * Pure and browser-safe (no astro:content, no JSON imports): the cart drawer's client
 * script calls it with settings that the layout renders into a data attribute, so the
 * settings stay CMS-editable content (src/content/settings/whatsapp.yaml).
 */

import { isDefaultVariant } from '../catalog/variant';
import type { CartLine, Money } from '../commerce/types';
import { PHONE_CODE, PHONE_LOCAL_DIGITS, PHONE_TRUNK } from '../locale';
import { formatMoney } from '../money';
import { WHATSAPP_TEMPLATE_PLACEHOLDERS } from '../placeholders';
import type { WhatsAppSettings } from '../settings/schema';
import { fill } from '../text';
import { shippingStatus } from './shipping';
import { cartCurrency, cartSubtotal, lineTotal } from './totals';

export { WHATSAPP_TEMPLATE_PLACEHOLDERS };

/** The digits of a phone number, as wa.me wants them. */
export function whatsappPhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

/** The number as the site shows it: the store's country code plus its local digits as the trunk prefix plus those digits, any other number with a plus sign. */
export function formatPhoneDisplay(phone: string): string {
  const digits = whatsappPhone(phone);
  if (!digits) return '';
  const local = new RegExp(`^${PHONE_CODE}(\\d{${PHONE_LOCAL_DIGITS}})$`).exec(
    digits,
  );
  return local ? `${PHONE_TRUNK}${local[1]}` : `+${digits}`;
}

/** The one wa.me builder: every WhatsApp link on the site goes through here. */
export function whatsappTextUrl(phone: string, text: string): string {
  return `https://wa.me/${whatsappPhone(phone)}?text=${encodeURIComponent(text)}`;
}

/** Formats an amount in the currency, or a money value in its own. */
function moneyIn(currency: string) {
  return (m: Money | number): string =>
    typeof m === 'number'
      ? formatMoney(m, currency)
      : formatMoney(m.amount, m.currency);
}

/** One item line per cart line, from the line templates (the no-variant one for the Default variant). */
function itemLines(lines: CartLine[], settings: WhatsAppSettings): string[] {
  const money = moneyIn(cartCurrency(lines));
  return lines.map((l) => {
    const noVariant = isDefaultVariant(l.variantTitle);
    return fill(
      noVariant ? settings.lineTemplateNoVariant : settings.lineTemplate,
      {
        qty: l.quantity,
        title: l.title,
        variant: l.variantTitle,
        // Carts saved before SKUs existed have none: fall back to the variant id rather than "undefined".
        sku: l.sku || l.variantId,
        unitPrice: money(l.price),
        lineTotal: money({
          amount: lineTotal(l),
          currency: l.price.currency,
        }),
      },
    );
  });
}

/**
 * Joins message lines with line breaks. A line that is empty or only spaces (an empty template, heading
 * or footer) is left out, so a message never has a blank line, before or after the item list.
 */
function joinMessage(parts: string[]): string {
  return parts
    .filter((line) => line.trim() !== '')
    .join('\n')
    .trim();
}

/**
 * `shipping` adds the free-shipping line before the total: the free note with the threshold when the
 * subtotal reaches it, the pending note below it or when the store has no free shipping. Without
 * `shipping` the message has no shipping line.
 * `ref` is the order reference: the message gets the `orderRefTemplate` line after the header, unless
 * there is no reference. An empty template writes no line.
 */
export function whatsappOrderMessage(
  lines: CartLine[],
  settings: WhatsAppSettings,
  shipping?: { threshold: number | undefined },
  ref?: string,
): string {
  const money = moneyIn(cartCurrency(lines));
  const items = itemLines(lines, settings);
  const total = cartSubtotal(lines);
  const shippingLines: string[] = [];
  if (shipping) {
    const { threshold } = shipping;
    shippingLines.push(
      threshold !== undefined && shippingStatus(total, threshold).free
        ? fill(settings.shippingFreeNote, { threshold: money(threshold) })
        : settings.shippingPendingNote,
    );
  }
  const refLines =
    ref !== undefined ? [fill(settings.orderRefTemplate, { ref })] : [];
  return joinMessage([
    settings.header,
    ...refLines,
    ...items,
    ...shippingLines,
    fill(settings.totalTemplate, { total: money(total) }),
    settings.footer,
  ]);
}

const twoDigits = (n: number): string => String(n).padStart(2, '0');

/** An order as the status message needs it: its reference, its lines and when it was sent (ms). */
export interface StatusOrder {
  ref: string;
  lines: CartLine[];
  createdAt: number;
}

/**
 * The message that asks the store about an order sent earlier. It names the order (reference, day and
 * hour in local time) and says it is not a new one, then repeats the detail so the store can still
 * fulfil it if the first message never went out. It has no shipping line and no reference line. The
 * detail follows the first line after one blank line, and an empty heading leaves that line and the blank out.
 */
export function orderStatusMessage(
  order: StatusOrder,
  settings: WhatsAppSettings,
): string {
  const sent = new Date(order.createdAt);
  const currency = cartCurrency(order.lines);
  const total = cartSubtotal(order.lines);
  const question = joinMessage([
    fill(settings.orderStatusTemplate, {
      ref: order.ref,
      date: `${twoDigits(sent.getDate())}/${twoDigits(sent.getMonth() + 1)}`,
      time: `${twoDigits(sent.getHours())}:${twoDigits(sent.getMinutes())}`,
    }),
  ]);
  const detail = joinMessage([
    settings.orderStatusDetailHeading,
    ...itemLines(order.lines, settings),
    fill(settings.totalTemplate, { total: moneyIn(currency)(total) }),
    settings.footer,
  ]);
  // The one blank line is added here, not by joinMessage, which removes blank lines. A heading of
  // spaces counts as empty: then the items follow the question on the next line.
  const gap = settings.orderStatusDetailHeading.trim() === '' ? '\n' : '\n\n';
  return [question, detail].filter((part) => part !== '').join(gap);
}

/** The wa.me link that opens a chat with the store, message prefilled. Throws when no phone is set. */
export function whatsappCheckoutUrl(
  lines: CartLine[],
  settings: WhatsAppSettings,
  shipping?: { threshold: number | undefined },
  ref?: string,
): string {
  if (!whatsappPhone(settings.phone))
    throw new Error(settings.missingPhoneMessage);
  return whatsappTextUrl(
    settings.phone,
    whatsappOrderMessage(lines, settings, shipping, ref),
  );
}

/**
 * The cart drawer's order link. The shipping line always comes from the store's free-shipping
 * threshold, so a cart message cannot leave it out. `ref` is the order reference.
 */
export function cartCheckoutUrl(
  lines: CartLine[],
  settings: WhatsAppSettings & { freeShippingThreshold: number | null },
  ref?: string,
): string {
  return whatsappCheckoutUrl(
    lines,
    settings,
    {
      threshold: settings.freeShippingThreshold ?? undefined,
    },
    ref,
  );
}
