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
  /** The orders sent to WhatsApp that are still fresh, newest first. */
  lastOrders?: readonly LastOrder[];
  /**
   * The reference of the order just sent, from the click until the cart has lines again or the drawer
   * is reopened: the sent panel for that order replaces the lines.
   */
  sentRef?: string;
  /** True while the older orders are listed. It is not saved: the drawer starts collapsed. */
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

/** The photo of a line: 60 px, or a plain tile of the same size when the line has no image. */
function lineImageHtml(line: CartLine): string {
  return line.image
    ? `<img src="${escapeHtml(line.image.src)}" alt="" class="size-15 shrink-0 rounded-lg bg-tile object-cover" />`
    : '<span class="size-15 shrink-0 rounded-lg bg-tile" aria-hidden="true"></span>';
}

/**
 * The price of one unit, lighter and smaller, right after the name: only for two or more units, where
 * the line total alone does not say it. It starts with a space so it can wrap to its own line; the
 * drawer hides it when it would (see `hideUnitPricesThatDoNotFit`).
 */
function unitPriceHtml(line: CartLine, copy: CartCopy): string {
  if (line.quantity < 2) return '';
  const price = formatMoney(line.price.amount, line.price.currency);
  const label = escapeHtml(fill(copy.unitPriceLabel, { price }));
  return ` <span data-unit-price class="whitespace-nowrap text-[12px] font-normal text-ink-muted">${label}</span>`;
}

/** One cart line as markup: thumbnail, title, variant, stepper, line total and a remove button. */
export function lineHtml(line: CartLine, copy: CartCopy): string {
  const title = escapeHtml(line.title);
  const variant = escapeHtml(variantLabel(line.variantTitle));
  const money = escapeHtml(
    formatMoney(line.price.amount * line.quantity, line.price.currency),
  );
  const remove = escapeHtml(fill(copy.ariaRemove, { title: line.title }));
  return `
    <div class="relative flex gap-3 border-b border-line py-2" data-line="${escapeHtml(line.variantId)}">
      ${lineImageHtml(line)}
      <div class="min-w-0 flex-1 pr-8">
        <p class="text-[15px] font-semibold"><span data-line-name>${title}</span>${unitPriceHtml(line, copy)}</p>
        ${variant ? `<p class="text-[13px] text-ink-muted">${variant}</p>` : ''}
        <div class="mt-1 flex w-fit items-center rounded-full border border-line">
          <button type="button" class="px-3 py-0.5 leading-5 text-ink-muted hover:text-ink" data-qty="-1" aria-label="${escapeHtml(copy.ariaDecrease)}">−</button>
          <span class="min-w-6 text-center text-[14px]">${line.quantity}</span>
          <button type="button" class="px-3 py-0.5 leading-5 text-ink-muted hover:text-ink" data-qty="1" aria-label="${escapeHtml(copy.ariaIncrease)}">+</button>
        </div>
      </div>
      <p class="self-end text-[15px] font-bold">${money}</p>
      <button type="button" class="absolute right-0 top-1.5 rounded-md p-1.5 text-ink-muted hover:bg-tile hover:text-ink" data-remove aria-label="${remove}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>`;
}

/** True when a unit price that starts at `hintTop` sits on the line where the name ends (`nameLastLineBottom`), not on a line below it. */
export function unitPriceFitsNameLine(
  hintTop: number,
  nameLastLineBottom: number,
): boolean {
  return hintTop < nameLastLineBottom;
}

/**
 * Hides each unit price that wrapped to a line of its own, so a row never gets taller for it. It
 * shows them all first and measures the laid-out boxes, so it also works again after a resize. It
 * only toggles `hidden` on the hint, never changes the text, so it cannot trigger itself.
 */
export function hideUnitPricesThatDoNotFit(root: ParentNode): void {
  for (const hint of root.querySelectorAll<HTMLElement>('[data-unit-price]')) {
    hint.hidden = false;
    const boxes = hint.parentElement
      ?.querySelector('[data-line-name]')
      ?.getClientRects();
    const last = boxes?.[boxes.length - 1];
    if (last) {
      hint.hidden = !unitPriceFitsNameLine(
        hint.getBoundingClientRect().top,
        last.bottom,
      );
    }
  }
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

/** The note of one saved order: the copy with the reference in bold and the time. The reference comes from storage, so it is escaped. */
function orderNoteHtml(
  order: LastOrder,
  copy: CartCopy,
  latest: boolean,
): string {
  return fill(escapeHtml(latest ? copy.lastOrderNote : copy.earlierOrderNote), {
    ref: `<strong class="font-bold text-ink">${escapeHtml(order.ref)}</strong>`,
    time: escapeHtml(orderTime(order.createdAt)),
  });
}

/** The look of a reopen button; the drawer markup uses the same classes for the newest order's button. */
const REOPEN_CLASS =
  'min-h-6 shrink-0 rounded-sm px-1 py-1 font-bold text-primary underline underline-offset-4 hover:text-primary-hover focus-visible:outline-none focus-visible:shadow-focus';

/**
 * An older order as a compact row: its note and a button that opens WhatsApp with a message asking
 * about that order. The button's accessible name carries the reference, so a screen reader can tell
 * the rows apart.
 */
function olderOrderRowHtml(
  order: LastOrder,
  index: number,
  copy: CartCopy,
): string {
  const noteId = `cart-order-note-${index}`;
  const ref = escapeHtml(order.ref);
  const name = escapeHtml(fill(copy.ariaOrderStatus, { ref: order.ref }));
  return `
    <div class="flex flex-wrap items-center justify-between gap-x-2 border-t border-line" data-order="${ref}">
      <span id="${noteId}" class="py-1">${orderNoteHtml(order, copy, false)}</span>
      <button type="button" class="${REOPEN_CLASS}" data-reopen="${ref}" aria-label="${name}">${escapeHtml(copy.orderStatusLabel)}</button>
    </div>`;
}

/**
 * Shows the recent orders under "Seguir comprando": the newest in the first row, with its reopen
 * button and, when there are older orders, the toggle that lists them below. Hidden when there are
 * no orders. `otherThanSent` is true on the sent screen, where "Último pedido" is the one in the
 * panel, so every row, the first included, reads as an earlier order.
 */
function renderOrders(
  doc: Document,
  orders: readonly LastOrder[],
  copy: CartCopy,
  expanded: boolean,
  otherThanSent: boolean,
): void {
  const [latest, ...older] = orders;
  byId(doc, 'cart-orders').hidden = latest === undefined;
  byId(doc, 'cart-order-note-0').innerHTML = latest
    ? orderNoteHtml(latest, copy, !otherThanSent)
    : '';
  const reopen = byId(doc, 'cart-orders-latest-open');
  if (latest) {
    reopen.dataset.reopen = latest.ref;
    reopen.setAttribute(
      'aria-label',
      fill(copy.ariaOrderStatus, { ref: latest.ref }),
    );
  } else {
    delete reopen.dataset.reopen;
    reopen.removeAttribute('aria-label');
  }
  const open = expanded && older.length > 0;
  const more = byId(doc, 'cart-orders-more');
  more.innerHTML = older
    .map((order, i) => olderOrderRowHtml(order, i + 1, copy))
    .join('');
  more.hidden = !open;
  const toggle = byId(doc, 'cart-orders-toggle');
  toggle.hidden = older.length === 0;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open
    ? copy.fewerOrdersLabel
    : fill(copy.moreOrdersLabel, { count: older.length });
}

/**
 * Shows the cart: the header count, the lines, the free-shipping bar, the totals and the checkout button.
 * Right after an order was sent (`sentRef`, empty cart, that order saved) the sent panel and its buttons take
 * the place of the bar, the lines, the totals and the checkout button. Otherwise, with or without lines, the
 * recent orders show under "Seguir comprando"; on the sent screen they are the other orders, without the one just sent.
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

  const count = byId(doc, 'cart-count');
  count.textContent = String(totals.count);
  count.classList.toggle('hidden', totals.count === 0);
  byId(doc, 'cart-clear').classList.toggle('hidden', lines.length === 0);

  byId(doc, 'cart-lines').innerHTML = lines.length
    ? lines.map((line) => lineHtml(line, copy)).join('')
    : emptyHtml(copy, threshold, orders.length > 0 && !sentView);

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
  for (const id of ['cart-sent', 'cart-reopen', 'cart-restore']) {
    byId(doc, id).hidden = !sentView;
  }
  byId(doc, 'cart-sent-ref').textContent = sentOrder?.ref ?? '';
  byId(doc, 'cart-live').textContent = sentOrder
    ? `${copy.sentTitle} ${sentOrder.ref}`
    : '';
  if (!sentView) hideUnitPricesThatDoNotFit(byId(doc, 'cart-lines'));

  renderOrders(
    doc,
    sentView ? orders.filter((order) => order.ref !== options.sentRef) : orders,
    copy,
    options.ordersExpanded ?? false,
    sentView,
  );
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
