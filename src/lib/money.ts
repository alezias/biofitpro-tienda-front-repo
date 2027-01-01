/**
 * Every way the site writes a price, in one place: the full format for carts, messages and product
 * pages, the card format for listings, and the short format for thresholds in copy. Pure and
 * browser-safe: the catalog cards, the cart drawer and the WhatsApp message all use it.
 */

import { CURRENCY_SIGN, MONEY_LOCALE } from './locale';

/** An amount in its currency, such as "$1,234.50". A currency code the runtime does not know gives "5.00 CODE". */
export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(MONEY_LOCALE, {
      style: 'currency',
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** A price as the card shows it: "$15.00", always two decimals and no thousands separator. */
export function usd(amount: number): string {
  return `${CURRENCY_SIGN}${amount.toFixed(2)}`;
}

/** An amount for copy: "$30" for whole units, "$30.50" otherwise. Works in whole cents, as shippingStatus does. */
export function thresholdText(amount: number): string {
  const cents = Math.round(amount * 100);
  return cents % 100 === 0
    ? `${CURRENCY_SIGN}${cents / 100}`
    : `${CURRENCY_SIGN}${(cents / 100).toFixed(2)}`;
}
