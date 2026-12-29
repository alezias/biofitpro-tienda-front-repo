import { thresholdText } from '../money';
import { fill } from '../text';

/** How far a cart is from free shipping. Pure: the cart and the WhatsApp message both use it. */
export interface ShippingStatus {
  /** True from the threshold on, the threshold itself included. */
  free: boolean;
  /** Money still missing to the threshold, in dollars rounded to cents; 0 when free. */
  remaining: number;
  /** Share of the threshold reached, from 0 to 1. */
  progress: number;
}

/** The free-shipping badge of a listing header: the copy with the threshold filled in, or nothing when the threshold is unset or 0. */
export function freeShippingBadge(
  threshold: number | undefined,
  template: string,
): string | undefined {
  return threshold !== undefined && threshold > 0
    ? fill(template, { threshold: thresholdText(threshold) })
    : undefined;
}

/** `threshold` is undefined when the store has no free shipping: then no cart is ever free. */
export function shippingStatus(
  subtotal: number,
  threshold: number | undefined,
): ShippingStatus {
  if (threshold === undefined)
    return { free: false, remaining: 0, progress: 0 };
  // Cart sums are floats and can land a hair under the exact total, so compare whole cents.
  const cents = Math.round(subtotal * 100);
  const free = cents >= Math.round(threshold * 100);
  const remaining = free
    ? 0
    : Math.round((threshold - cents / 100) * 100) / 100;
  // A threshold of 0 means every cart is already free shipping, so the bar is full.
  const progress =
    threshold > 0 ? Math.min(1, Math.max(0, cents / 100 / threshold)) : 1;
  return { free, remaining, progress };
}
