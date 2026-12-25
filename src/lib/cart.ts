/**
 * Client-side cart on nanostores (persisted to localStorage), and the recent orders sent to WhatsApp.
 * Pages render server-side; the cart drawer hydrates on the client.
 */
import { persistentAtom } from '@nanostores/persistent';
import type { CartLine } from './commerce/types';

export const cartLines = persistentAtom<CartLine[]>('biofitpro-cart', [], {
  encode: JSON.stringify,
  decode: JSON.parse,
});

/** Adds a line, merging the same variant: the quantities add up, and `keep` says whose price and names stay. */
function mergeLine(line: CartLine, keep: 'added' | 'existing'): void {
  const lines = [...cartLines.get()];
  const at = lines.findIndex((l) => l.variantId === line.variantId);
  const existing = lines[at];
  if (existing) {
    lines[at] = {
      ...(keep === 'added' ? line : existing),
      quantity: existing.quantity + line.quantity,
    };
  } else lines.push(line);
  cartLines.set(lines);
}

/** Adds a line from the page. A variant already in the cart takes the page's price and names, which are newer. */
export function addLine(line: CartLine) {
  mergeLine(line, 'added');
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

/**
 * A removal that "Deshacer" can take back: the cart before it and after it, and the name of the product
 * removed (none when the whole cart was emptied). It holds only while the cart is still `after`, so any
 * later change, from this page or another tab, ends it.
 */
export interface CartRemoval {
  title: string | undefined;
  before: CartLine[];
  after: CartLine[];
}

/** Takes one line out of the cart. Undefined when the cart has no such line. */
export function removeLine(variantId: string): CartRemoval | undefined {
  const before = cartLines.get();
  const line = before.find((l) => l.variantId === variantId);
  if (!line) return undefined;
  setQuantity(variantId, 0);
  return { title: line.title, before, after: cartLines.get() };
}

/** Empties the cart, keeping what it held. Undefined when it was already empty. */
export function emptyCart(): CartRemoval | undefined {
  const before = cartLines.get();
  if (before.length === 0) return undefined;
  clearCart();
  return { title: undefined, before, after: cartLines.get() };
}

/** Puts the cart back as it was before the removal, unless it has changed since. */
export function undoRemoval(removal: CartRemoval): void {
  if (cartLines.get() === removal.after) cartLines.set(removal.before);
}

/** An order handed to WhatsApp: its reference, a copy of the cart lines and when it was sent (ms). */
export interface LastOrder {
  ref: string;
  lines: CartLine[];
  createdAt: number;
}

/** How long each saved order stays available to reopen or restore, in milliseconds (24 hours). */
export const LAST_ORDER_TTL_MS = 24 * 60 * 60 * 1000;

/** How far ahead of the clock a saved order may be dated before it counts as invalid (5 minutes). */
export const ORDER_FUTURE_SKEW_MS = 5 * 60 * 1000;

/** How many orders are kept: the one just sent and the three before it. A newer one pushes the oldest out. */
export const MAX_SAVED_ORDERS = 4;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCartLine(value: unknown): value is CartLine {
  if (!isRecord(value) || !isRecord(value.price)) return false;
  if (
    value.image !== undefined &&
    !(isRecord(value.image) && typeof value.image.src === 'string')
  ) {
    return false;
  }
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

/** The order a parsed value holds, or null when it is not a well-formed order. */
function toOrder(value: unknown): LastOrder | null {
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

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** One saved order held by a storage string, or null when the text is not a well-formed order. */
export function parseLastOrder(text: string): LastOrder | null {
  return toOrder(parseJson(text));
}

/**
 * The saved orders held by a storage string: the well-formed entries in their stored order. A bad
 * entry is dropped alone; text that is not a list gives an empty list. The cap is not applied here,
 * because it must count only the fresh orders (see freshOrders).
 */
export function parseLastOrders(text: string): LastOrder[] {
  const value = parseJson(text);
  if (!Array.isArray(value)) return [];
  return value
    .map(toOrder)
    .filter((order): order is LastOrder => order !== null);
}

/**
 * The saved orders, newest first. They are cleared by saving an empty list, never undefined: the
 * persistence library deletes the storage key for undefined, and deleting a missing key throws in
 * happy-dom, where every first read of an empty key does it.
 */
export const lastOrders = persistentAtom<LastOrder[]>('biofitpro-orders', [], {
  encode: JSON.stringify,
  decode: parseLastOrders,
});

/** True while the order is no more than 24 hours old at `now` and not dated more than 5 minutes ahead of it. */
export function isFreshOrder(order: LastOrder, now: number): boolean {
  const age = now - order.createdAt;
  return age <= LAST_ORDER_TTL_MS && age >= -ORDER_FUTURE_SKEW_MS;
}

/**
 * The saved orders that are still fresh, newest first, no more than the cap. The cap counts after the
 * stale ones are dropped, so stale entries in front of a fresh one cannot hide it.
 */
export function freshOrders(now: number = Date.now()): LastOrder[] {
  return lastOrders
    .get()
    .filter((order) => isFreshOrder(order, now))
    .slice(0, MAX_SAVED_ORDERS);
}

/** The saved order with this reference while it is still fresh. */
export function freshOrderByRef(
  ref: string,
  now: number = Date.now(),
): LastOrder | undefined {
  return freshOrders(now).find((order) => order.ref === ref);
}

/** Drops the saved orders that are stale (or dated in the future). */
export function forgetExpiredOrders(now: number = Date.now()): void {
  const fresh = freshOrders(now);
  if (fresh.length !== lastOrders.get().length) lastOrders.set(fresh);
}

/**
 * Saves the lines as the newest order under `ref`; the cart is not touched. The list keeps the newest
 * four fresh orders; an older order with the same reference is replaced.
 */
export function saveOrder(
  lines: readonly CartLine[],
  ref: string,
  now: number = Date.now(),
): void {
  const order: LastOrder = {
    ref,
    lines: lines.map((l) => ({ ...l })),
    createdAt: now,
  };
  const others = freshOrders(now).filter((o) => o.ref !== ref);
  lastOrders.set([order, ...others].slice(0, MAX_SAVED_ORDERS));
}

/** Saves the cart's order (see saveOrder), then empties the cart. */
export function placeOrder(
  lines: readonly CartLine[],
  ref: string,
  now: number = Date.now(),
): void {
  saveOrder(lines, ref, now);
  clearCart();
}

/**
 * Puts the lines of the order with this reference back in the cart (added to what is there, merging
 * the same variant), then forgets that order and any stale one. Other fresh orders stay. An expired
 * or unknown reference restores nothing.
 */
export function restoreLastOrder(ref: string, now: number = Date.now()): void {
  const order = freshOrderByRef(ref, now);
  // The saved line is the older one, so a variant already in the cart keeps its own price and names.
  if (order) for (const line of order.lines) mergeLine({ ...line }, 'existing');
  lastOrders.set(freshOrders(now).filter((o) => o.ref !== ref));
}

/** The storage key that held the single last order before the list existed. */
export const LEGACY_ORDER_KEY = 'biofitpro-last-order';

/**
 * Moves an order saved under the old single-order key into the list, once: a fresh well-formed one
 * joins after the newer orders, and the old key is then set to null, so orders placed before the
 * list existed still show. A malformed old value is cleared and ignored. The old key holds the text
 * "null" afterwards, never nothing, as the old store wrote it.
 */
export function migrateLegacyOrder(
  now: number = Date.now(),
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): void {
  // Browsers that deny storage throw on the `localStorage` getter itself, so it is read inside the
  // try: an optional migration must never stop the cart from starting.
  try {
    const store = storage ?? localStorage;
    const text = store.getItem(LEGACY_ORDER_KEY);
    if (text === null || text === 'null') return;
    store.setItem(LEGACY_ORDER_KEY, 'null');
    const old = parseLastOrder(text);
    if (!old || !isFreshOrder(old, now)) return;
    const others = freshOrders(now).filter((o) => o.ref !== old.ref);
    lastOrders.set([...others, old].slice(0, MAX_SAVED_ORDERS));
  } catch {
    // Storage is unavailable: there is nothing to migrate.
  }
}
