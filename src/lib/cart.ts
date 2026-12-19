/**
 * Client-side cart on nanostores (persisted to localStorage), and the last order sent to WhatsApp.
 * Pages render server-side; the cart drawer hydrates on the client.
 */
import { persistentAtom } from '@nanostores/persistent';
import type { CartLine } from './commerce/types';

export const cartLines = persistentAtom<CartLine[]>('biofitpro-cart', [], {
  encode: JSON.stringify,
  decode: JSON.parse,
});

export function addLine(line: CartLine) {
  const lines = [...cartLines.get()];
  const existing = lines.find((l) => l.variantId === line.variantId);
  if (existing) existing.quantity += line.quantity;
  else lines.push(line);
  cartLines.set(lines);
}

export function setQuantity(variantId: string, quantity: number) {
  const lines = cartLines
    .get()
    .map((l) => (l.variantId === variantId ? { ...l, quantity } : l))
    .filter((l) => l.quantity > 0);
  cartLines.set(lines);
}

export function clearCart() {
  cartLines.set([]);
}

export function cartCount(): number {
  return cartLines.get().reduce((n, l) => n + l.quantity, 0);
}

export function cartTotal(): number {
  return cartLines.get().reduce((n, l) => n + l.price.amount * l.quantity, 0);
}

/** An order handed to WhatsApp: its reference, a copy of the cart lines and when it was sent (ms). */
export interface LastOrder {
  ref: string;
  lines: CartLine[];
  createdAt: number;
}

/** How long the last order stays available to reopen or restore, in milliseconds (24 hours). */
export const LAST_ORDER_TTL_MS = 24 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCartLine(value: unknown): value is CartLine {
  if (!isRecord(value) || !isRecord(value.price)) return false;
  return (
    typeof value.variantId === 'string' &&
    typeof value.productHandle === 'string' &&
    typeof value.title === 'string' &&
    typeof value.variantTitle === 'string' &&
    typeof value.quantity === 'number' &&
    typeof value.price.amount === 'number' &&
    typeof value.price.currency === 'string'
  );
}

/** The last order held by a storage string, or null when the text is not a well-formed order (or holds null). */
export function parseLastOrder(text: string): LastOrder | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (
    !isRecord(value) ||
    typeof value.ref !== 'string' ||
    typeof value.createdAt !== 'number' ||
    !Array.isArray(value.lines) ||
    !value.lines.every(isCartLine)
  ) {
    return null;
  }
  return { ref: value.ref, lines: value.lines, createdAt: value.createdAt };
}

/**
 * The saved order, or null when there is none. It is cleared by saving null, never undefined: the
 * persistence library deletes the storage key for undefined, and deleting a missing key throws in
 * happy-dom, where every first read of an empty key does it.
 */
export const lastOrder = persistentAtom<LastOrder | null>(
  'biofitpro-last-order',
  null,
  { encode: JSON.stringify, decode: parseLastOrder },
);

/** The last order while it is still fresh: sent no more than 24 hours before `now`. */
export function freshLastOrder(
  now: number = Date.now(),
): LastOrder | undefined {
  const order = lastOrder.get();
  return order && now - order.createdAt <= LAST_ORDER_TTL_MS
    ? order
    : undefined;
}

/** Drops a stored last order that is older than 24 hours. */
export function forgetExpiredOrder(now: number = Date.now()): void {
  if (lastOrder.get() && !freshLastOrder(now)) lastOrder.set(null);
}

/** Saves the lines as the last order under `ref`, then empties the cart. */
export function placeOrder(
  lines: readonly CartLine[],
  ref: string,
  now: number = Date.now(),
): void {
  lastOrder.set({ ref, lines: lines.map((l) => ({ ...l })), createdAt: now });
  clearCart();
}

/**
 * Puts the last order's lines back in the cart (added to what is there, merging the same variant),
 * then forgets the order. An expired order is forgotten without being restored.
 */
export function restoreLastOrder(now: number = Date.now()): void {
  const order = freshLastOrder(now);
  if (order) for (const line of order.lines) addLine({ ...line });
  lastOrder.set(null);
}
