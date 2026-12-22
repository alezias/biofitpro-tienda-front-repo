/**
 * The order box of a product page: the variant chips, the quantity and the two actions. The page is
 * drawn with the first variant that can be bought and a quantity of 1. This script moves the choice
 * and the quantity, and keeps the price, the WhatsApp link and the add button in step with them. The
 * add button carries the current line as data-cart-line with data-quick-add; the cart's click handler
 * adds that line and opens the drawer. Lines and messages both come from productCartLine. The box also
 * reports the page view of the product and the WhatsApp order of the order link to the analytics layer.
 * A compact buy bar on a phone is handed to buy-bar.ts, which moves it between its two layouts.
 */

import { track } from '../analytics';
import { itemsData } from '../analytics/items';
import {
  clampQuantity,
  defaultVariant,
  type OrderProduct,
  type OrderVariant,
  productCartLine,
} from '../catalog/variant';
import { parseWhatsAppSettings } from '../checkout/browser-config';
import { whatsappCheckoutUrl } from '../checkout/whatsapp';
import { formatMoney } from '../money';
import type { WhatsAppSettings } from '../settings/schema';
import { initBuyBar } from './buy-bar';

/** Reads a JSON attribute the page wrote; undefined when the attribute is missing or is not JSON. */
function readJson<T>(raw: string | undefined): T | undefined {
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

/**
 * Wires one order box (the element with data-product-order). The WhatsApp settings are read from <body>
 * the way the cart reads them; a caller may pass them instead. Does nothing when the box's own data is missing.
 */
export function initProductOrder(
  root: HTMLElement,
  whatsapp: WhatsAppSettings = parseWhatsAppSettings(
    document.body.dataset.whatsapp,
  ),
  report: typeof track = track,
): void {
  const product = readJson<OrderProduct>(root.dataset.product);
  if (!product || !Array.isArray(product.variants)) return;
  const start = defaultVariant(product.variants);
  if (!start) return;

  // A Map, not an object: a variant id from the page is looked up as data, never as a property name.
  const variants = new Map(product.variants.map((v) => [v.id, v]));
  const chips = [
    ...root.querySelectorAll<HTMLButtonElement>('[data-variant-id]'),
  ];
  const current = root.querySelector<HTMLElement>('[data-variant-current]');
  const price = root.querySelector<HTMLElement>('[data-product-price]');
  const [minus, plus] = root.querySelectorAll<HTMLButtonElement>(
    '[data-quantity] button',
  );
  const output = root.querySelector<HTMLOutputElement>(
    '[data-quantity] output',
  );
  const orderLink = root.querySelector<HTMLAnchorElement>(
    '[data-order-whatsapp] a',
  );
  const addTarget = root.querySelector<HTMLElement>('[data-add-to-cart]');
  const addButton = root.querySelector<HTMLButtonElement>(
    '[data-add-to-cart] button',
  );

  let selected: OrderVariant = start;
  let quantity = 1;

  const currentLine = () => productCartLine(product, selected, quantity);

  const render = (): void => {
    const line = currentLine();
    for (const chip of chips) {
      chip.setAttribute(
        'aria-pressed',
        String(chip.dataset.variantId === selected.id),
      );
    }
    if (current) current.textContent = selected.title;
    if (price)
      price.textContent = formatMoney(
        selected.price.amount,
        selected.price.currency,
      );
    if (output) output.textContent = String(quantity);
    if (orderLink) orderLink.href = whatsappCheckoutUrl([line], whatsapp);
    if (addTarget) addTarget.dataset.cartLine = JSON.stringify(line);
    if (addButton) addButton.disabled = !selected.available;
  };

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      const next = variants.get(chip.dataset.variantId ?? '');
      if (!next?.available) return;
      selected = next;
      render();
    });
  }
  minus?.addEventListener('click', () => {
    quantity = clampQuantity(quantity - 1);
    render();
  });
  plus?.addEventListener('click', () => {
    quantity = clampQuantity(quantity + 1);
    render();
  });

  orderLink?.addEventListener('click', () => {
    report('order_sent', itemsData([currentLine()]));
  });

  initBuyBar(root);
  render();
  report('view_item', itemsData([currentLine()]));
}
