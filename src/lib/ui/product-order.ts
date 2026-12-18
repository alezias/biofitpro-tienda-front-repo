/**
 * The order box of a product page: the variant chips, the quantity and the two actions. The page is
 * drawn with the first variant that can be bought and a quantity of 1. This script moves the choice
 * and the quantity, keeps the price, the WhatsApp link and the add button in step with them, and adds
 * the line to the cart. Lines and messages both come from productCartLine, so they always agree.
 */
import { addLine } from '../cart';
import {
  clampQuantity,
  defaultVariant,
  type OrderProduct,
  type OrderVariant,
  productCartLine,
} from '../catalog/variant';
import { formatMoney, whatsappCheckoutUrl } from '../checkout/whatsapp';
import type { WhatsAppSettings } from '../settings/schema';

/** Reads a JSON attribute the page wrote; undefined when the attribute is missing or is not JSON. */
function readJson<T>(raw: string | undefined): T | undefined {
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

/** Wires one order box (the element with data-product-order). Does nothing when its data is missing. */
export function initProductOrder(root: HTMLElement): void {
  const product = readJson<OrderProduct>(root.dataset.product);
  const whatsapp = readJson<WhatsAppSettings>(root.dataset.whatsapp);
  if (
    !product ||
    !Array.isArray(product.variants) ||
    typeof whatsapp?.phone !== 'string'
  )
    return;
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
  const addButton = root.querySelector<HTMLButtonElement>(
    '[data-add-to-cart] button',
  );

  let selected: OrderVariant = start;
  let quantity = 1;

  const render = (): void => {
    const line = productCartLine(product, selected, quantity);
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
  addButton?.addEventListener('click', () => {
    if (!selected.available) return;
    addLine(productCartLine(product, selected, quantity));
  });

  render();
}
