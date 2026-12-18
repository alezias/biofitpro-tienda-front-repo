/**
 * The cart drawer's view and its actions as plain functions. The drawer script wires the page to
 * them, and the tests run them on a small document. Copy and values arrive as arguments (the layout
 * writes them into <body>), so nothing here reads settings. Values from localStorage are escaped
 * before they reach markup.
 */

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

/** One cart line as markup: thumbnail, title, variant, stepper, line total and a remove button. */
export function lineHtml(line: CartLine, copy: CartCopy): string {
  const title = escapeHtml(line.title);
  const variant = escapeHtml(variantLabel(line.variantTitle));
  const money = escapeHtml(
    formatMoney(line.price.amount * line.quantity, line.price.currency),
  );
  const image = line.image
    ? `<img src="${escapeHtml(line.image.src)}" alt="" class="size-20 shrink-0 rounded-xl bg-tile object-cover" />`
    : '<span class="size-20 shrink-0 rounded-xl bg-tile" aria-hidden="true"></span>';
  const remove = escapeHtml(fill(copy.ariaRemove, { title: line.title }));
  return `
    <div class="relative flex gap-4 border-b border-line py-4" data-line="${escapeHtml(line.variantId)}">
      ${image}
      <div class="min-w-0 flex-1 pr-8">
        <p class="text-[15px] font-semibold">${title}</p>
        ${variant ? `<p class="text-[13px] text-ink-muted">${variant}</p>` : ''}
        <div class="mt-2 flex w-fit items-center rounded-full border border-line">
          <button type="button" class="px-3 py-1 text-ink-muted hover:text-ink" data-qty="-1" aria-label="${escapeHtml(copy.ariaDecrease)}">−</button>
          <span class="min-w-6 text-center text-[14px]">${line.quantity}</span>
          <button type="button" class="px-3 py-1 text-ink-muted hover:text-ink" data-qty="1" aria-label="${escapeHtml(copy.ariaIncrease)}">+</button>
        </div>
      </div>
      <p class="self-end text-[15px] font-bold">${money}</p>
      <button type="button" class="absolute right-0 top-3 rounded-md p-1.5 text-ink-muted hover:bg-tile hover:text-ink" data-remove aria-label="${remove}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>`;
}

function emptyHtml(copy: CartCopy, threshold: number): string {
  const line2 = fill(copy.emptyLine2, { threshold: thresholdText(threshold) });
  return `<p class="py-16 text-center text-[15px] text-ink-muted">${escapeHtml(copy.emptyLine1)}<br />${escapeHtml(line2)}</p>`;
}

/** The element with the id. Throws when the drawer markup lacks it, so a missing part fails at once. */
export function byId(doc: Document, id: string): HTMLElement {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`The cart drawer has no #${id}`);
  return el;
}

/** Shows the cart: the header count, the lines, the free-shipping bar, the totals and the checkout button. */
export function renderCart(
  doc: Document,
  lines: readonly CartLine[],
  options: CartViewOptions,
): void {
  const { copy, threshold } = options;
  const totals = cartTotals(lines, threshold);

  const count = byId(doc, 'cart-count');
  count.textContent = String(totals.count);
  count.classList.toggle('hidden', totals.count === 0);

  byId(doc, 'cart-lines').innerHTML = lines.length
    ? lines.map((line) => lineHtml(line, copy)).join('')
    : emptyHtml(copy, threshold);

  byId(doc, 'cart-shipping-text').textContent = shippingBarText(totals, copy);
  byId(doc, 'cart-shipping-fill').style.width =
    `${Math.round(totals.progress * 100)}%`;

  const money = formatMoney(totals.subtotal, totals.currency);
  byId(doc, 'cart-subtotal').textContent = money;
  byId(doc, 'cart-shipping-value').textContent = totals.free
    ? copy.shippingFreeValue
    : copy.shippingPendingValue;
  byId(doc, 'cart-total').textContent = money;

  (byId(doc, 'cart-checkout') as HTMLButtonElement).disabled =
    lines.length === 0;
}

/** The line a control with data-cart-line adds: its JSON, with the page's quantity and variant when the control is the main button. */
export function lineFromControl(
  control: HTMLElement,
  doc: ParentNode,
): CartLine {
  const value: unknown = JSON.parse(control.dataset.cartLine ?? 'null');
  if (
    typeof value !== 'object' ||
    value === null ||
    typeof (value as { variantId?: unknown }).variantId !== 'string'
  ) {
    throw new Error('The add button has no cart line');
  }
  const line = value as CartLine;
  // Quick-add controls on other cards keep their own quantity and variant.
  if (control.hasAttribute('data-quick-add')) return line;

  const qtyInput = doc.querySelector<HTMLInputElement>('[data-qty-input]');
  const typed = Math.floor(Number(qtyInput?.value ?? 1));
  line.quantity = Number.isNaN(typed) ? 1 : Math.max(typed, 1);

  const picked = doc.querySelector<HTMLElement>(
    '[data-variant-picker] [aria-pressed="true"]',
  );
  if (picked?.dataset.variantId) {
    line.variantId = picked.dataset.variantId;
    line.sku = picked.dataset.variantSku;
    line.variantTitle = picked.dataset.variantTitle ?? line.variantTitle;
  }
  return line;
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
