/**
 * The cart drawer's view and its actions as plain functions. The drawer script wires the page to
 * them, and the tests run them on a small document. Copy and values arrive as arguments (the layout
 * writes them into <body>), so nothing here reads settings. Values from localStorage are escaped
 * before they reach markup.
 */

import type { LastOrder } from '../cart';
import { variantLabel } from '../catalog/variant';
import type { CartCopy } from '../checkout/browser-config';
import { shippingStatus, thresholdText } from '../checkout/shipping';
import { formatMoney } from '../checkout/whatsapp';
import type { CartLine } from '../commerce/types';
import { escapeHtml, fill } from '../text';

export interface CartViewOptions {
  copy: CartCopy;
  /** The subtotal in dollars from which shipping is free. */
  threshold: number;
  /** The orders sent to WhatsApp that are still fresh, newest first (the sent one included). */
  lastOrders?: readonly LastOrder[];
  /**
   * The reference of the order just sent, from the click until the cart has lines again or the drawer
   * is reopened: the sent panel for that order replaces the lines.
   */
  sentRef?: string;
  /** True while every row of the order table is listed, not only the first. It is not saved: the drawer starts collapsed. */
  ordersExpanded?: boolean;
  /** Whether the Subtotal row shows above Shipping and Total (a cart setting). */
  showSubtotal: boolean;
  /** Whether the payment note shows under the Total (a cart setting). */
  showPaymentNote: boolean;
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
  threshold: number,
): CartTotals {
  const subtotal = lines.reduce(
    (sum, line) => sum + line.price.amount * line.quantity,
    0,
  );
  return {
    count: lines.reduce((n, line) => n + line.quantity, 0),
    subtotal,
    currency: lines[0]?.price.currency ?? 'USD',
    ...shippingStatus(subtotal, threshold),
  };
}

/** The free-shipping bar: the "done" text from the threshold on, otherwise the amount still missing. */
function shippingBarText(totals: CartTotals, copy: CartCopy): string {
  return totals.free
    ? copy.freeShippingDone
    : fill(copy.freeShippingRemaining, {
        remaining: thresholdText(totals.remaining),
      });
}

/** The photo of a line: 76 px, or a plain tile of the same size when the line has no image. */
function lineImageHtml(line: CartLine): string {
  return line.image
    ? `<img src="${escapeHtml(line.image.src)}" alt="" class="size-19 shrink-0 rounded-lg bg-tile object-cover" />`
    : '<span class="size-19 shrink-0 rounded-lg bg-tile" aria-hidden="true"></span>';
}

/**
 * The price of one unit, lighter and smaller, between the stepper and the line total: only for two or
 * more units, where the total alone does not say it. It truncates with an ellipsis instead of wrapping
 * or pushing the total to another line.
 */
function unitPriceHtml(line: CartLine, copy: CartCopy): string {
  if (line.quantity < 2) return '';
  const price = formatMoney(line.price.amount, line.price.currency);
  const label = escapeHtml(fill(copy.unitPriceLabel, { price }));
  return `<span data-unit-price class="min-w-0 truncate text-[12px] text-ink-muted max-[360px]:text-[11px]">${label}</span>`;
}

/** One cart line as markup: thumbnail, title, variant, a row with the stepper, the unit price and the line total, and a remove button. */
export function lineHtml(line: CartLine, copy: CartCopy): string {
  const title = escapeHtml(line.title);
  const variant = escapeHtml(variantLabel(line.variantTitle));
  const money = escapeHtml(
    formatMoney(line.price.amount * line.quantity, line.price.currency),
  );
  const remove = escapeHtml(fill(copy.ariaRemove, { title: line.title }));
  return `
    <div class="relative flex gap-3 border-b border-line py-2.5" data-line="${escapeHtml(line.variantId)}">
      ${lineImageHtml(line)}
      <div class="min-w-0 flex-1">
        <p class="pr-8 text-[15px] font-semibold">${title}</p>
        ${variant ? `<p class="text-[13px] text-ink-muted">${variant}</p>` : ''}
        <div class="mt-1 flex items-center gap-2">
          <div class="flex shrink-0 items-center rounded-full border border-line">
            <button type="button" class="h-8 min-w-9 px-3 leading-5 text-ink-muted hover:text-ink" data-qty="-1" aria-label="${escapeHtml(copy.ariaDecrease)}">−</button>
            <span class="min-w-6 text-center text-[14px]">${line.quantity}</span>
            <button type="button" class="h-8 min-w-9 px-3 leading-5 text-ink-muted hover:text-ink" data-qty="1" aria-label="${escapeHtml(copy.ariaIncrease)}">+</button>
          </div>
          ${unitPriceHtml(line, copy)}
          <p class="ml-auto shrink-0 text-[15px] font-bold">${money}</p>
        </div>
      </div>
      <button type="button" class="absolute right-0 top-1.5 rounded-md p-1.5 text-ink-muted hover:bg-tile hover:text-ink" data-remove aria-label="${remove}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>`;
}

/** The empty-cart message. `compact` trims its padding, so the recent orders fit under it on a short screen. */
function emptyHtml(
  copy: CartCopy,
  threshold: number,
  compact: boolean,
): string {
  const line2 = fill(copy.emptyLine2, { threshold: thresholdText(threshold) });
  const padding = compact ? 'py-3' : 'py-16';
  return `<p class="${padding} text-center text-[15px] text-ink-muted">${escapeHtml(copy.emptyLine1)}<br />${escapeHtml(line2)}</p>`;
}

/** The element with the id. Throws when the drawer markup lacks it, so a missing part fails at once. */
export function byId(doc: Document, id: string): HTMLElement {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`The cart drawer has no #${id}`);
  return el;
}

/** Wires the header's clear button: empties the cart and moves focus to the close button. */
export function bindClear(doc: Document, clear: () => void): void {
  byId(doc, 'cart-clear').addEventListener('click', () => {
    clear();
    byId(doc, 'cart-close').focus();
  });
}

/** The local time of day of an order, such as 10:42, in Ecuadorian Spanish and 24 hours. `timeZone` is for tests; the browser's own is used by default. */
export function orderTime(createdAt: number, timeZone?: string): string {
  return new Date(createdAt).toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
}

/** The most rows the order table lists, on the sent screen and on the normal one. */
const SHOWN_ORDER_ROWS = 3;

/** The most lines the sent panel's summary lists before it says how many more there are. */
const SUMMARY_LINES = 3;

/**
 * The orders the table lists: the newest ones as stored, without the one on the sent panel (`sentRef`,
 * undefined on the normal screen), no more than three.
 */
function tableOrders(
  orders: readonly LastOrder[],
  sentRef: string | undefined,
): LastOrder[] {
  return orders
    .filter((order) => order.ref !== sentRef)
    .slice(0, SHOWN_ORDER_ROWS);
}

/** The look of a reopen button: a link in the primary colour. */
const REOPEN_CLASS =
  'min-h-6 shrink-0 rounded-sm px-1 py-1 font-bold text-primary underline underline-offset-4 hover:text-primary-hover focus-visible:outline-none focus-visible:shadow-focus';

/**
 * One order as a table row: the reference in monospace, the time, and a button that opens WhatsApp
 * with a message asking about that order. The button's accessible name carries the reference, so a
 * screen reader can tell the rows apart. The reference comes from storage, so it is escaped.
 */
function orderRowHtml(order: LastOrder, copy: CartCopy): string {
  const ref = escapeHtml(order.ref);
  const name = escapeHtml(fill(copy.ariaOrderStatus, { ref: order.ref }));
  return `
    <li class="flex items-center justify-between gap-x-2 py-0.5" data-order="${ref}">
      <span class="min-w-0"><span class="font-mono text-[11.5px] font-bold text-ink">${ref}</span> <span class="ml-1 text-ink-muted">${escapeHtml(orderTime(order.createdAt))}</span></span>
      <button type="button" class="${REOPEN_CLASS}" data-reopen="${ref}" aria-label="${name}">${escapeHtml(copy.orderStatusLabel)}</button>
    </li>`;
}

/**
 * Shows the order table under "Seguir comprando": a row for each order in `rows`, the first one when
 * collapsed, and the toggle that lists the rest (only with two or more rows). Hidden when there are no rows.
 */
function renderOrders(
  doc: Document,
  rows: readonly LastOrder[],
  copy: CartCopy,
  expanded: boolean,
): void {
  byId(doc, 'cart-orders').hidden = rows.length === 0;
  const open = expanded && rows.length > 1;
  byId(doc, 'cart-orders-list').innerHTML = rows
    .slice(0, open ? rows.length : 1)
    .map((order) => orderRowHtml(order, copy))
    .join('');
  const toggle = byId(doc, 'cart-orders-toggle');
  toggle.hidden = rows.length < 2;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open
    ? copy.fewerOrdersLabel
    : fill(copy.moreOrdersLabel, { count: rows.length - 1 });
}

/** One line of the sent summary, such as "2 × Creatina (Oreo)"; the variant is left out for the default one. */
function summaryLineHtml(line: CartLine): string {
  const variant = variantLabel(line.variantTitle);
  const text = `${line.quantity} × ${line.title}${variant ? ` (${variant})` : ''}`;
  return `<li class="truncate">${escapeHtml(text)}</li>`;
}

/** Fills the sent panel's summary: up to three lines, "y N más" for the rest, and the order total. */
function renderSummary(
  doc: Document,
  order: LastOrder | undefined,
  copy: CartCopy,
  threshold: number,
): void {
  const lines = order?.lines ?? [];
  byId(doc, 'cart-sent-lines').innerHTML = lines
    .slice(0, SUMMARY_LINES)
    .map(summaryLineHtml)
    .join('');
  const more = byId(doc, 'cart-sent-more');
  more.hidden = lines.length <= SUMMARY_LINES;
  more.textContent = fill(copy.sentSummaryMore, {
    count: lines.length - SUMMARY_LINES,
  });
  const totals = cartTotals(lines, threshold);
  byId(doc, 'cart-sent-total').textContent = formatMoney(
    totals.subtotal,
    totals.currency,
  );
}

/**
 * Shows the cart: the header count, the lines, the free-shipping bar, the totals and the checkout button.
 * Right after an order was sent (`sentRef`, empty cart, that order saved) the sent panel and its button take
 * the place of the bar, the lines, the totals and the checkout button. The order table shows under
 * "Seguir comprando" on both screens: the newest three orders, without the one on the sent panel.
 */
export function renderCart(
  doc: Document,
  lines: readonly CartLine[],
  options: CartViewOptions,
): void {
  const { copy, threshold } = options;
  const orders = options.lastOrders ?? [];
  const totals = cartTotals(lines, threshold);
  const empty = lines.length === 0;
  const sentOrder =
    empty && options.sentRef !== undefined
      ? orders.find((order) => order.ref === options.sentRef)
      : undefined;
  const sentView = sentOrder !== undefined;
  const rows = tableOrders(orders, sentView ? options.sentRef : undefined);

  const count = byId(doc, 'cart-count');
  count.textContent = String(totals.count);
  count.classList.toggle('hidden', totals.count === 0);
  byId(doc, 'cart-clear').classList.toggle('hidden', lines.length === 0);

  byId(doc, 'cart-lines').innerHTML = lines.length
    ? lines.map((line) => lineHtml(line, copy)).join('')
    : emptyHtml(copy, threshold, rows.length > 0);

  byId(doc, 'cart-shipping-text').textContent = shippingBarText(totals, copy);
  byId(doc, 'cart-shipping-fill').style.width =
    `${Math.round(totals.progress * 100)}%`;

  const money = formatMoney(totals.subtotal, totals.currency);
  byId(doc, 'cart-subtotal').textContent = money;
  byId(doc, 'cart-shipping-value').textContent = totals.free
    ? copy.shippingFreeValue
    : copy.shippingPendingValue;
  byId(doc, 'cart-total').textContent = money;
  byId(doc, 'cart-subtotal-row').hidden = !options.showSubtotal;
  byId(doc, 'cart-payment-note').hidden = !options.showPaymentNote;

  (byId(doc, 'cart-checkout') as HTMLButtonElement).disabled = empty;

  for (const id of [
    'cart-shipping',
    'cart-lines',
    'cart-totals',
    'cart-checkout',
  ]) {
    byId(doc, id).hidden = sentView;
  }
  for (const id of ['cart-sent', 'cart-reopen']) {
    byId(doc, id).hidden = !sentView;
  }
  byId(doc, 'cart-sent-ref').textContent = sentOrder?.ref ?? '';
  renderSummary(doc, sentOrder, copy, threshold);
  byId(doc, 'cart-live').textContent = sentOrder
    ? `${copy.sentTitle} ${sentOrder.ref}`
    : '';

  renderOrders(doc, rows, copy, options.ordersExpanded ?? false);
}

/** Moves focus to the sent panel's title, so a screen reader reads it where the lines were. */
export function focusSentTitle(doc: Document): void {
  byId(doc, 'cart-sent-title').focus();
}

/**
 * The line a control with data-cart-line adds, exactly as the page wrote it: the product page's add
 * button and the cards' add buttons carry the full line (variant and quantity included).
 */
export function lineFromControl(control: HTMLElement): CartLine {
  const value: unknown = JSON.parse(control.dataset.cartLine ?? 'null');
  if (
    typeof value !== 'object' ||
    value === null ||
    typeof (value as { variantId?: unknown }).variantId !== 'string'
  ) {
    throw new Error('The add button has no cart line');
  }
  return value as CartLine;
}

/** The quantity change a click inside the drawer asks for: a remove (0) or one stepper move. Undefined for any other click. */
export function lineChange(
  target: HTMLElement,
  lines: readonly CartLine[],
): { variantId: string; quantity: number } | undefined {
  const row = target.closest<HTMLElement>('[data-line]');
  const variantId = row?.dataset.line;
  if (!variantId) return undefined;
  if (target.closest('[data-remove]')) return { variantId, quantity: 0 };
  const step = target.closest<HTMLElement>('[data-qty]');
  const line = lines.find((l) => l.variantId === variantId);
  if (!step || !line) return undefined;
  return {
    variantId,
    quantity: line.quantity + Number(step.dataset.qty),
  };
}

/** A short pop of the header count when a line is added. Skipped for reduced motion. */
export function popBadge(badge: HTMLElement): void {
  const reduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || typeof badge.animate !== 'function') return;
  badge.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], {
    duration: 260,
    easing: 'ease-out',
  });
}
