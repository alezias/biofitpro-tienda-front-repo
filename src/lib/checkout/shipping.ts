/** How far a cart is from free shipping. Pure: the cart and the WhatsApp message both use it. */
export interface ShippingStatus {
  /** True from the threshold on, the threshold itself included. */
  free: boolean;
  /** Money still missing to the threshold, in dollars rounded to cents; 0 when free. */
  remaining: number;
  /** Share of the threshold reached, from 0 to 1. */
  progress: number;
}

export function shippingStatus(
  subtotal: number,
  threshold: number,
): ShippingStatus {
  const free = subtotal >= threshold;
  const remaining = free ? 0 : Math.round((threshold - subtotal) * 100) / 100;
  // A threshold of 0 means every cart is already free shipping, so the bar is full.
  const progress =
    threshold > 0 ? Math.min(1, Math.max(0, subtotal / threshold)) : 1;
  return { free, remaining, progress };
}
