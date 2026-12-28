/**
 * The sums of a cart, written once: the drawer, the WhatsApp message and the product page read them
 * here. Pure and browser-safe.
 */

import type { CartLine } from '../commerce/types';
import { shippingStatus } from './shipping';

/** The currency a cart without lines is shown in. */
const DEFAULT_CURRENCY = 'USD';

/** The price of a line: its unit price times its quantity, in the line's own currency. */
export function lineTotal(line: CartLine): number {
  return line.price.amount * line.quantity;
}

/** The sum of the line totals. A float: compare it in whole cents (see shippingStatus). */
export function cartSubtotal(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

/** The number of units in the cart, not of lines. */
export function cartUnits(lines: readonly CartLine[]): number {
  return lines.reduce((n, line) => n + line.quantity, 0);
}

/** The currency of the cart: the first line's. */
export function cartCurrency(lines: readonly CartLine[]): string {
  return lines[0]?.price.currency ?? DEFAULT_CURRENCY;
}

/** What the cart shows in its header, bar and totals, computed from the lines. */
export interface CartTotals {
  count: number;
  subtotal: number;
  currency: string;
  free: boolean;
  remaining: number;
  progress: number;
}

export function cartTotals(
  lines: readonly CartLine[],
  threshold: number | undefined,
): CartTotals {
  const subtotal = cartSubtotal(lines);
  return {
    count: cartUnits(lines),
    subtotal,
    currency: cartCurrency(lines),
    ...shippingStatus(subtotal, threshold),
  };
}
