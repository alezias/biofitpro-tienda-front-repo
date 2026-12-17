/**
 * WhatsApp checkout: turns the cart into a wa.me link with the order prefilled.
 * Pure and browser-safe (no astro:content, no JSON imports): the cart drawer's client
 * script calls it with settings that the layout renders into a data attribute, so the
 * settings stay CMS-editable content (src/data/settings/whatsapp.json).
 */
import type { CartLine, Money } from '../commerce/types';
import { fill } from '../text';

export interface WhatsAppSettings {
  /** The store's number in international format; anything but digits is ignored ("+1 555-010-0000" works). */
  phone: string;
  /** First line of the message. */
  header: string;
  /** One line per cart item. Placeholders: {qty} {title} {variant} {sku} {unitPrice} {lineTotal}. */
  lineTemplate: string;
  /** Used instead of lineTemplate when the item has no real variant (a single "Default" variant). */
  lineTemplateNoVariant: string;
  /** Placeholder: {total}. */
  totalTemplate: string;
  /** Last line of the message; may be empty. */
  footer: string;
  /** Shown in the cart when `phone` is empty. */
  missingPhoneMessage: string;
}

/** Variant titles that mean "no variant": Shopify's and the template's single-variant names. */
const NO_VARIANT = new Set(['', 'default', 'default title']);

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** The digits of a phone number, as wa.me wants them. */
export function whatsappPhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function whatsappOrderMessage(
  lines: CartLine[],
  settings: WhatsAppSettings,
): string {
  const currency = lines[0]?.price.currency ?? 'USD';
  const money = (m: Money | number) =>
    typeof m === 'number'
      ? formatMoney(m, currency)
      : formatMoney(m.amount, m.currency);
  const items = lines.map((l) => {
    const noVariant = NO_VARIANT.has(l.variantTitle.trim().toLowerCase());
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
          amount: l.price.amount * l.quantity,
          currency: l.price.currency,
        }),
      },
    );
  });
  const total = lines.reduce((sum, l) => sum + l.price.amount * l.quantity, 0);
  return [
    settings.header,
    '',
    ...items,
    '',
    fill(settings.totalTemplate, { total: money(total) }),
    settings.footer,
  ]
    .filter(
      (line, i, all) =>
        !(line === '' && (i === all.length - 1 || all[i + 1] === '')),
    )
    .join('\n')
    .trim();
}

/** The wa.me link that opens a chat with the store, message prefilled. Throws when no phone is set. */
export function whatsappCheckoutUrl(
  lines: CartLine[],
  settings: WhatsAppSettings,
): string {
  const phone = whatsappPhone(settings.phone);
  if (!phone) throw new Error(settings.missingPhoneMessage);
  return `https://wa.me/${phone}?text=${encodeURIComponent(whatsappOrderMessage(lines, settings))}`;
}
