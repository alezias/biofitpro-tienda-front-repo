/**
 * The cart drawer's view and its actions as plain functions. The drawer script wires the page to
 * them, and the tests run them on a small document. Copy and values arrive as arguments (the layout
 * writes them into <body>), so nothing here reads settings. Values from localStorage are escaped
 * before they reach markup.
 */

import type { CartRemoval, LastOrder } from '../cart';
import type { CartFinding } from '../cart-refresh';
import { variantLabel } from '../catalog/variant';
import type { CartCopy } from '../checkout/browser-config';
import { type CartTotals, cartTotals, lineTotal } from '../checkout/totals';
import type { CartLine } from '../commerce/types';
import { TIME_LOCALE } from '../locale';
import { formatMoney, thresholdText } from '../money';
import { routes } from '../routes';
import { escapeHtml, fill } from '../text';

export interface CartViewOptions {
  copy: CartCopy;
  /** The subtotal in dollars from which shipping is free; undefined when the store has no free shipping. */
  threshold: number | undefined;
  /** The orders sent to WhatsApp that are still fresh, newest first (the sent one included). */
  lastOrders?: readonly LastOrder[];
  /**
   * The reference of the order just sent, from the click until the cart has lines again or the drawer
   * is reopened: the sent panel for that order replaces the lines.
   */
  sentRef?: string;
  /** True while every row of the order table is listed, not only the first. It is not saved: the drawer starts collapsed. */
  ordersExpanded?: boolean;
  /** The last removal; its message and "Deshacer" show while the lines are still the ones it left. */
  removal?: CartRemoval;
  /** What the check against today's catalog did, one sentence each (see noticeLines). */
  notice?: readonly string[];
  /** Whether the Subtotal row shows above Shipping and Total (a cart setting). */
  showSubtotal: boolean;
  /** Whether the payment note shows under the Total (a cart setting). */
  showPaymentNote: boolean;
  /**
   * True in the CMS preview: what the script draws then says which field it comes from, or `none` for what
   * the site works out from the visitor's cart.
   */
  marks?: boolean;
  /** For the CMS preview, the cart field behind each sentence of `notice`. */
  noticeFields?: ReadonlyMap<string, keyof CartCopy>;
}

/** In the CMS preview, what to draw in place of the visitor's cart; undefined draws the cart itself. */
export type CartSample = (
  view: CartViewOptions,
) => { lines: readonly CartLine[]; options: CartViewOptions } | undefined;

/** Says on the document which sample the drawer is to draw (cart-samples.ts); null gives the cart back. */
export const CART_SAMPLE_EVENT = 'cart:sample';

/** The mark of a text of the cart settings. */
const cartField = (key: keyof CartCopy): string => `settings/cart#${key}`;

/** The mark as an attribute of markup the script writes; nothing outside the preview. */
const markAttr = (marks: boolean, mark: string): string =>
  marks ? ` data-cms="${mark}"` : '';

/** Marks an element of the drawer whose text the script writes; nothing outside the preview. */
function setMark(element: HTMLElement, marks: boolean, mark: string): void {
  if (marks) element.dataset.cms = mark;
}

/** The free-shipping bar: the "done" text from the threshold on, otherwise the amount still missing. */
function shippingBarText(totals: CartTotals, copy: CartCopy): string {
  return totals.free
    ? copy.freeShippingDone
    : fill(copy.freeShippingRemaining, {
        remaining: thresholdText(totals.remaining),
      });
}

/** The address of the line's product page with its variant, escaped. Undefined for a saved line that names no product. */
function lineHref(line: CartLine): string | undefined {
  if (typeof line.productHandle !== 'string' || line.productHandle === '') {
    return undefined;
  }
  const variantId = variantLabel(line.variantTitle)
    ? line.variantId
    : undefined;
  return escapeHtml(routes.product(line.productHandle, variantId));
}

/**
 * The photo of a line: 76 px, or a plain tile of the same size when the line has no image. With an
 * address it opens the product for a pointer only: the title is the link for the keyboard and screen
 * readers, so the product is announced once.
 */
function lineImageHtml(line: CartLine, href: string | undefined): string {
  const photo = line.image
    ? `<img src="${escapeHtml(line.image.src)}" alt="" class="size-19 shrink-0 rounded-lg bg-plinth object-cover" />`
    : '<span class="size-19 shrink-0 rounded-lg bg-plinth" aria-hidden="true"></span>';
  return href
    ? `<a href="${href}" class="flex shrink-0 self-start" tabindex="-1" aria-hidden="true">${photo}</a>`
    : photo;
}

/**
 * The price of one unit, lighter and smaller, between the stepper and the line total: only for two or
 * more units, where the total alone does not say it. It truncates with an ellipsis instead of wrapping
 * or pushing the total to another line.
 */
function unitPriceHtml(line: CartLine, copy: CartCopy, marks: boolean): string {
  if (line.quantity < 2) return '';
  const price = formatMoney(line.price.amount, line.price.currency);
  const label = escapeHtml(fill(copy.unitPriceLabel, { price }));
  return `<span data-unit-price${markAttr(marks, cartField('unitPriceLabel'))} class="min-w-0 truncate text-caption text-ink-muted">${label}</span>`;
}

/** The text under a line's name: the variant and the product's size, such as "Chocolate · 4 lb"; each part is left out when the line has none. */
function variantText(line: CartLine): string {
  return [
    variantLabel(line.variantTitle),
    typeof line.size === 'string' ? line.size.trim() : undefined,
  ]
    .filter((part): part is string => Boolean(part))
    .join(' · ');
}

/** One cart line as markup: thumbnail, title, variant, a row with the stepper, the unit price and the line total, and a remove button. */
export function lineHtml(
  line: CartLine,
  copy: CartCopy,
  marks = false,
): string {
  const title = escapeHtml(line.title);
  const href = lineHref(line);
  const titleHtml = href
    ? `<a href="${href}" class="underline-offset-4 hover:underline">${title}</a>`
    : title;
  const variant = escapeHtml(variantText(line));
  const money = escapeHtml(formatMoney(lineTotal(line), line.price.currency));
  const named = (text: string): string =>
    escapeHtml(fill(text, { title: line.title }));
  return `
    <div class="relative flex gap-3 border-b border-line py-2.5" data-line="${escapeHtml(line.variantId)}"${markAttr(marks, 'none')}>
      ${lineImageHtml(line, href)}
      <div class="min-w-0 flex-1">
        <p class="pr-8 text-body font-semibold">${titleHtml}</p>
        ${variant ? `<p class="text-note text-ink-muted">${variant}</p>` : ''}
        <div class="mt-1 flex items-center gap-2">
          <div class="flex shrink-0 items-center rounded-pill border border-line">
            <button type="button" class="relative h-8 min-w-9 px-3 leading-5 text-ink-muted [--tap:-6px_-4px] hover:text-ink" data-tap data-qty="-1" aria-label="${named(copy.ariaDecrease)}">−</button>
            <span class="min-w-6 text-center text-label">${line.quantity}</span>
            <button type="button" class="relative h-8 min-w-9 px-3 leading-5 text-ink-muted [--tap:-6px_-4px] hover:text-ink" data-tap data-qty="1" aria-label="${named(copy.ariaIncrease)}">+</button>
          </div>
          ${unitPriceHtml(line, copy, marks)}
          <p class="ml-auto shrink-0 text-body font-bold">${money}</p>
        </div>
      </div>
      <button type="button" class="absolute right-0 top-1.5 rounded-md p-1.5 text-ink-muted hover:bg-plinth hover:text-ink" data-tap data-remove aria-label="${named(copy.ariaRemove)}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>`;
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
  return new Date(createdAt).toLocaleTimeString(TIME_LOCALE, {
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
  'min-h-6 shrink-0 rounded-sm px-1 py-1 font-bold text-primary underline underline-offset-4 hover:text-primary-hover';

/**
 * One order as a table row: the reference in monospace, the time, and a button that opens WhatsApp
 * with a message asking about that order. The button's accessible name carries the reference, so a
 * screen reader can tell the rows apart. The reference comes from storage, so it is escaped.
 */
function orderRowHtml(
  order: LastOrder,
  copy: CartCopy,
  marks: boolean,
): string {
  const ref = escapeHtml(order.ref);
  const name = escapeHtml(fill(copy.ariaOrderStatus, { ref: order.ref }));
  return `
    <li class="flex items-center justify-between gap-x-2 py-0.5" data-order="${ref}"${markAttr(marks, 'none')}>
      <span class="min-w-0"><span class="font-mono text-caption font-bold text-ink">${ref}</span> <span class="ml-1 text-ink-muted">${escapeHtml(orderTime(order.createdAt))}</span></span>
      <button type="button" class="${REOPEN_CLASS}" data-reopen="${ref}"${markAttr(marks, cartField('orderStatusLabel'))} aria-label="${name}">${escapeHtml(copy.orderStatusLabel)}</button>
    </li>`;
}

/**
 * Shows the order history under "Seguir comprando": one row, "Pedidos anteriores (n)", that is a button
 * with aria-expanded. The table of the orders in `rows` shows only while `expanded`; the whole block is
 * hidden when there are no rows.
 */
function renderOrders(
  doc: Document,
  rows: readonly LastOrder[],
  copy: CartCopy,
  expanded: boolean,
  marks: boolean,
): void {
  byId(doc, 'cart-orders').hidden = rows.length === 0;
  const open = expanded && rows.length > 0;
  const list = byId(doc, 'cart-orders-list');
  list.hidden = !open;
  list.innerHTML = rows
    .map((order) => orderRowHtml(order, copy, marks))
    .join('');
  byId(doc, 'cart-orders-toggle').setAttribute('aria-expanded', String(open));
  const label = byId(doc, 'cart-orders-label');
  label.textContent = fill(copy.ordersHeading, { count: rows.length });
  setMark(label, marks, cartField('ordersHeading'));
}

/** One line of the sent summary, such as "2 × Creatina (Oreo)"; the variant is left out for the default one. */
function summaryLineHtml(line: CartLine, marks: boolean): string {
  const variant = variantLabel(line.variantTitle);
  const text = `${line.quantity} × ${line.title}${variant ? ` (${variant})` : ''}`;
  return `<li class="truncate"${markAttr(marks, 'none')}>${escapeHtml(text)}</li>`;
}

/** Fills the sent panel's summary: up to three lines, "y N más" for the rest, and the order total. */
function renderSummary(
  doc: Document,
  order: LastOrder | undefined,
  copy: CartCopy,
  threshold: number | undefined,
  marks: boolean,
): void {
  const lines = order?.lines ?? [];
  byId(doc, 'cart-sent-lines').innerHTML = lines
    .slice(0, SUMMARY_LINES)
    .map((line) => summaryLineHtml(line, marks))
    .join('');
  const more = byId(doc, 'cart-sent-more');
  more.hidden = lines.length <= SUMMARY_LINES;
  more.textContent = fill(copy.sentSummaryMore, {
    count: lines.length - SUMMARY_LINES,
  });
  setMark(more, marks, cartField('sentSummaryMore'));
  const totals = cartTotals(lines, threshold);
  const total = byId(doc, 'cart-sent-total');
  total.textContent = formatMoney(totals.subtotal, totals.currency);
  setMark(total, marks, 'none');
}

/**
 * Shows the cart: the header count, the lines, the free-shipping bar, the totals and the checkout button.
 * An empty cart swaps the bar, the totals and the checkout button for the empty state (and drops
 * "Seguir comprando", which its own button replaces). Right after an order was sent (`sentRef`, empty
 * cart, that order saved) the sent panel and its button take the place of those instead. The order
 * history shows under "Seguir comprando" on all three screens: the newest three orders, without the one
 * on the sent panel, behind one collapsed row.
 */
export function renderCart(
  doc: Document,
  lines: readonly CartLine[],
  options: CartViewOptions,
): void {
  const { copy, threshold, marks = false } = options;
  const orders = options.lastOrders ?? [];
  const totals = cartTotals(lines, threshold);
  const empty = lines.length === 0;
  const sentOrder =
    empty && options.sentRef !== undefined
      ? orders.find((order) => order.ref === options.sentRef)
      : undefined;
  const sentView = sentOrder !== undefined;
  const emptyView = empty && !sentView;
  const rows = tableOrders(orders, sentView ? options.sentRef : undefined);

  const count = byId(doc, 'cart-count');
  count.textContent = String(totals.count);
  setMark(count, marks, 'none');
  count.classList.toggle('hidden', totals.count === 0);
  byId(doc, 'cart-clear').classList.toggle('hidden', lines.length === 0);

  byId(doc, 'cart-lines').innerHTML = lines
    .map((line) => lineHtml(line, copy, marks))
    .join('');

  if (threshold !== undefined) {
    const bar = byId(doc, 'cart-shipping-text');
    bar.textContent = shippingBarText(totals, copy);
    setMark(
      bar,
      marks,
      cartField(totals.free ? 'freeShippingDone' : 'freeShippingRemaining'),
    );
    byId(doc, 'cart-shipping-fill').style.width =
      `${Math.round(totals.progress * 100)}%`;
  }

  const money = formatMoney(totals.subtotal, totals.currency);
  const subtotal = byId(doc, 'cart-subtotal');
  subtotal.textContent = money;
  setMark(subtotal, marks, 'none');
  const shipping = byId(doc, 'cart-shipping-value');
  const shippingKey = totals.free
    ? 'shippingFreeValue'
    : 'shippingPendingValue';
  shipping.textContent = copy[shippingKey];
  setMark(shipping, marks, cartField(shippingKey));
  const total = byId(doc, 'cart-total');
  total.textContent = money;
  setMark(total, marks, 'none');
  byId(doc, 'cart-subtotal-row').hidden = !options.showSubtotal;
  byId(doc, 'cart-payment-note').hidden = !options.showPaymentNote;

  (byId(doc, 'cart-checkout') as HTMLButtonElement).disabled = empty;

  for (const id of [
    'cart-shipping',
    'cart-lines',
    'cart-totals',
    'cart-checkout',
  ]) {
    byId(doc, id).hidden = empty;
  }
  // No free shipping, no bar.
  if (threshold === undefined) byId(doc, 'cart-shipping').hidden = true;
  byId(doc, 'cart-empty').hidden = !emptyView;
  byId(doc, 'cart-continue').hidden = emptyView;
  // The footer holds only the history in the empty state, so it goes when there is no history either.
  byId(doc, 'cart-footer').hidden = emptyView && rows.length === 0;
  for (const id of ['cart-sent', 'cart-reopen']) {
    byId(doc, id).hidden = !sentView;
  }
  const ref = byId(doc, 'cart-sent-ref');
  ref.textContent = sentOrder?.ref ?? '';
  setMark(ref, marks, 'none');
  renderSummary(doc, sentOrder, copy, threshold, marks);
  const removed = removalText(lines, options.removal, copy);
  renderUndo(doc, removed, options.removal, copy, marks);
  const notice = renderNotice(
    doc,
    options.notice ?? [],
    marks ? options.noticeFields : undefined,
  );
  // The live region reads the change out. It is written only when it differs, so another render does not repeat it.
  // A note already read is not read again once another message has taken its place.
  const live = byId(doc, 'cart-live');
  const unsaid = notice.fresh || live.textContent === notice.text;
  const said = sentOrder
    ? `${copy.sentTitle} ${sentOrder.ref}`
    : removed || (unsaid ? notice.text : '');
  if (live.textContent !== said) live.textContent = said;

  renderOrders(doc, rows, copy, options.ordersExpanded ?? false, marks);
}

/** One sentence for each thing the check did, naming the product and its flavor. */
export function noticeLines(
  findings: readonly CartFinding[],
  copy: CartCopy,
): string[] {
  return findings.map((finding) => {
    const variant = variantLabel(finding.variantTitle);
    const title = variant ? `${finding.title} (${variant})` : finding.title;
    if (finding.kind === 'removed') return fill(copy.itemRemoved, { title });
    const { amount, currency } = finding.price;
    return fill(copy.priceChanged, {
      title,
      price: formatMoney(amount, currency),
    });
  });
}

/** The sentences of noticeLines, each once, with the cart field each comes from, for the CMS preview. */
export function noticeSentences(
  findings: readonly CartFinding[],
  copy: CartCopy,
): Map<string, keyof CartCopy> {
  const texts = noticeLines(findings, copy);
  return new Map(
    findings.map((finding, index): [string, keyof CartCopy] => [
      texts[index] ?? '',
      finding.kind === 'removed' ? 'itemRemoved' : 'priceChanged',
    ]),
  );
}

/** Shows the note, a paragraph per sentence, or hides it. `fresh` is true when its text changed. */
function renderNotice(
  doc: Document,
  sentences: readonly string[],
  fields: ReadonlyMap<string, keyof CartCopy> | undefined,
): { text: string; fresh: boolean } {
  const box = byId(doc, 'cart-notice');
  const before = Array.from(box.children, (child) => child.textContent).join(
    ' ',
  );
  box.replaceChildren(
    ...sentences.map((sentence) => {
      const paragraph = doc.createElement('p');
      paragraph.textContent = sentence;
      const field = fields?.get(sentence);
      if (field) setMark(paragraph, true, cartField(field));
      return paragraph;
    }),
  );
  box.hidden = sentences.length === 0;
  const text = sentences.join(' ');
  return { text, fresh: text !== before };
}

/** The line that says what was just removed, or nothing when there is no removal to take back. */
function removalText(
  lines: readonly CartLine[],
  removal: CartRemoval | undefined,
  copy: CartCopy,
): string {
  if (!removal || removal.after !== lines) return '';
  return removal.title === undefined
    ? copy.undoCleared
    : fill(copy.undoRemoved, { title: removal.title });
}

/** Shows the removal message with its "Deshacer" button, or hides both. */
function renderUndo(
  doc: Document,
  message: string,
  removal: CartRemoval | undefined,
  copy: CartCopy,
  marks: boolean,
): void {
  byId(doc, 'cart-undo').hidden = message === '';
  const text = byId(doc, 'cart-undo-text');
  text.textContent = message;
  // Without a product's name the removal was the whole cart.
  setMark(
    text,
    marks,
    cartField(removal?.title === undefined ? 'undoCleared' : 'undoRemoved'),
  );
  const button = byId(doc, 'cart-undo-button');
  button.textContent = copy.undoLabel;
  setMark(button, marks, cartField('undoLabel'));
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

/** Asks the page to show a cart line's product itself. A page that does cancels the event. */
export const SHOW_PRODUCT_EVENT = 'cart:show-product';

export interface ShowProductDetail {
  handle: string;
  variantId: string;
}

/**
 * For a click on a line's photo or title: true when the page showed the product itself, so the link is
 * not followed. A click that asks for a new tab or window is left to the browser.
 */
export function showProductInPage(
  event: MouseEvent,
  lines: readonly CartLine[],
): boolean {
  const link = (event.target as HTMLElement).closest('a');
  if (!link || event.button !== 0) return false;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
    return false;
  }
  const variantId = link.closest<HTMLElement>('[data-line]')?.dataset.line;
  const line = lines.find((l) => l.variantId === variantId);
  if (!line) return false;
  const request = new CustomEvent<ShowProductDetail>(SHOW_PRODUCT_EVENT, {
    cancelable: true,
    detail: { handle: line.productHandle, variantId: line.variantId },
  });
  if (link.ownerDocument.dispatchEvent(request)) return false;
  event.preventDefault();
  return true;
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
