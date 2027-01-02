/**
 * The order box of a product page: the variant chips, the quantity and the two actions. The page is
 * drawn with the first variant that can be bought and a quantity of 1. This script moves the choice
 * and the quantity, and keeps the price, the WhatsApp link and the add button in step with them. The
 * add button carries the current line as data-cart-line with data-quick-add; the cart's click handler
 * adds that line and opens the drawer. Lines and messages both come from productCartLine. The box also
 * reports the page view of the product and the WhatsApp order of the order link to the analytics layer.
 * With other products or another flavor in the cart the order link first opens a panel (OrderAsk.astro):
 * add the product to the cart (or see the cart, when it is already there), order it alone, or cancel. A
 * sold-out product that is not in the cart goes straight to WhatsApp. An order is reported and saved with
 * the past orders only when a link opens WhatsApp; the cart is left as it is. Its message is a cart
 * order's, with a reference and the shipping line.
 * The page's address may name the variant to start on, and a cart line of this product picks its variant
 * in place (SHOW_PRODUCT_EVENT). A sold-out or unknown one changes nothing.
 * A compact buy bar on a phone is handed to buy-bar.ts, which moves it between its two layouts.
 * The site's CMS patches the page in place and then dispatches `cms:updated` on the document: the box reads
 * its product and the WhatsApp settings again and draws them, with the same flavor and quantity. In its preview
 * the price carries a mark that names the chosen flavor's price, and it follows the choice.
 */

import { track } from '../analytics';
import { itemsData } from '../analytics/items';
import { cartLines, saveOrder } from '../cart';
import {
  clampQuantity,
  defaultVariant,
  type OrderProduct,
  type OrderVariant,
  productCartLine,
} from '../catalog/variant';
import {
  cartConfigSource,
  parseWhatsAppSettings,
} from '../checkout/browser-config';
import { newWhatsAppOrder } from '../checkout/order';
import type { CartLine } from '../commerce/types';
import { formatMoney } from '../money';
import { VARIANT_PARAM } from '../routes';
import type { WhatsAppBrowserSettings } from '../settings';
import { fill } from '../text';
import { initBuyBar } from './buy-bar';
import { SHOW_PRODUCT_EVENT, type ShowProductDetail } from './cart-view';
import { measureScrollbar } from './scrollbar-gap';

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
 * Wires one order box (the element with data-product-order). The WhatsApp settings are read where the cart
 * reads them; a caller may pass them instead. Does nothing when the box's own data is missing.
 */
export function initProductOrder(
  root: HTMLElement,
  given?: WhatsAppBrowserSettings,
  report: typeof track = track,
  readCart: () => readonly CartLine[] = () => cartLines.get(),
  search: string = window.location.search,
): void {
  const readProduct = (): OrderProduct | undefined => {
    const read = readJson<OrderProduct>(root.dataset.product);
    return read && Array.isArray(read.variants) ? read : undefined;
  };
  const drawn = readProduct();
  if (!drawn) return;
  let product: OrderProduct = drawn;
  const readWhatsApp = (): WhatsAppBrowserSettings =>
    given ?? parseWhatsAppSettings(cartConfigSource(document).data.whatsapp);
  let whatsapp = readWhatsApp();
  const wanted = new URLSearchParams(search).get(VARIANT_PARAM);
  const start =
    product.variants.find((v) => v.id === wanted && v.available) ??
    defaultVariant(product.variants);
  if (!start) return;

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

  const addCount = root.querySelector<HTMLElement>('[data-bar-add-count]');
  const ask = root.querySelector<HTMLDialogElement>('[data-order-ask]');
  const askTitle = ask?.querySelector<HTMLElement>('[data-ask-title]');
  const askAdd = ask?.querySelector<HTMLButtonElement>('[data-ask-add] button');
  const askAddLabel = ask?.querySelector<HTMLElement>('[data-ask-add-label]');
  const askLink = ask?.querySelector<HTMLAnchorElement>('[data-ask-order] a');

  let selected: OrderVariant = start;
  let quantity = 1;

  const currentLine = () => productCartLine(product, selected, quantity);

  // One order for each flavor and quantity while the product stays the same: the link holds its reference
  // before it is followed, and following it again saves the same order, not a copy.
  const orders = new Map<string, ReturnType<typeof newWhatsAppOrder>>();
  const currentOrder = () => {
    const key = JSON.stringify([selected.id, quantity]);
    let order = orders.get(key);
    if (!order) {
      order = newWhatsAppOrder([currentLine()], whatsapp);
      orders.set(key, order);
    }
    return order;
  };

  /** A link is opening WhatsApp with this product's order: it is counted and saved. */
  const sendOrder = (): void => {
    const lines = [currentLine()];
    report('order_sent', itemsData(lines));
    saveOrder(lines, currentOrder().ref);
  };

  const inCart = (): boolean =>
    readCart().some((line) => line.variantId === selected.id);

  /** The parts of the question that follow the flavor and quantity. */
  const renderAsk = (): void => {
    if (askAddLabel) {
      askAddLabel.textContent =
        (inCart() ? askAddLabel.dataset.view : askAddLabel.dataset.add) ?? '';
    }
    if (askLink) askLink.href = currentOrder().url;
  };

  const render = (): void => {
    const line = currentLine();
    // Looked up on each draw: a CMS edit can add or remove flavors.
    for (const chip of root.querySelectorAll<HTMLElement>(
      '[data-variant-id]',
    )) {
      chip.setAttribute(
        'aria-pressed',
        String(chip.dataset.variantId === selected.id),
      );
    }
    const current = root.querySelector<HTMLElement>('[data-variant-current]');
    if (current) current.textContent = selected.title;
    if (price) {
      price.textContent = formatMoney(
        selected.price.amount,
        selected.price.currency,
      );
      // Only the CMS preview writes the mark, so it is moved where there is one and never added.
      const mark = price.dataset.cms;
      if (mark !== undefined) {
        price.dataset.cms = mark.replace(
          /\[id=[^\]]*\]/,
          `[id=${selected.id}]`,
        );
      }
    }
    if (output) output.textContent = String(quantity);
    if (orderLink) orderLink.href = currentOrder().url;
    if (addTarget) addTarget.dataset.cartLine = JSON.stringify(line);
    if (addButton) addButton.disabled = !selected.available;
    // The stuck bar has no picker, so its add button says how many it adds.
    if (addCount) {
      addCount.textContent = fill(addCount.dataset.template ?? '', {
        count: quantity,
      });
      addTarget?.toggleAttribute('data-bar-counted', quantity > 1);
    }
    renderAsk();
  };

  const openAsk = (dialog: HTMLDialogElement, count: number): void => {
    const template =
      count === 1 ? dialog.dataset.titleOne : dialog.dataset.titleMany;
    if (askTitle) askTitle.textContent = fill(template ?? '', { count });
    // The cart may have changed since the last draw.
    renderAsk();
    measureScrollbar();
    dialog.showModal();
  };

  /** Picks the variant, if this product has it and it can be bought. */
  const choose = (variantId: string | undefined): void => {
    const next = product.variants.find((v) => v.id === variantId);
    if (!next?.available) return;
    selected = next;
    render();
  };

  // One listener on the box, so that a flavor button added later works too.
  root.addEventListener('click', (event) => {
    const chip = (event.target as Element).closest<HTMLElement>(
      '[data-variant-id]',
    );
    choose(chip?.dataset.variantId);
  });
  document.addEventListener(SHOW_PRODUCT_EVENT, (event) => {
    const { handle, variantId } = (event as CustomEvent<ShowProductDetail>)
      .detail;
    if (handle !== product.handle) return;
    event.preventDefault();
    choose(variantId);
  });
  minus?.addEventListener('click', () => {
    quantity = clampQuantity(quantity - 1);
    render();
  });
  plus?.addEventListener('click', () => {
    quantity = clampQuantity(quantity + 1);
    render();
  });

  orderLink?.addEventListener('click', (event) => {
    const cart = readCart();
    // The question reminds that the cart holds something else. A sold-out product that is not in the cart
    // is not asked about: there is nothing to add and nothing of it to see.
    const holdsOther = cart.some((line) => line.variantId !== selected.id);
    if (ask && holdsOther && (selected.available || inCart())) {
      const count = cart.reduce((sum, line) => sum + line.quantity, 0);
      event.preventDefault();
      openAsk(ask, count);
      return;
    }
    sendOrder();
  });
  // A middle click opens the link in a new tab with no click event, and with no question.
  orderLink?.addEventListener('auxclick', (event) => {
    if (event.button === 1) sendOrder();
  });

  if (ask) {
    // The dialog fills the screen, so a tap on it and not on the panel inside is a tap outside.
    ask.addEventListener('click', (event) => {
      if (event.target === ask) ask.close();
    });
    ask
      .querySelector('[data-ask-cancel] button')
      ?.addEventListener('click', () => ask.close());
    // Closed first: saving the order throws when the browser's storage is full, and WhatsApp opens all the same.
    askLink?.addEventListener('click', () => {
      ask.close();
      sendOrder();
    });
    askLink?.addEventListener('auxclick', (event) => {
      if (event.button !== 1) return;
      ask.close();
      sendOrder();
    });
    askAdd?.addEventListener('click', () => {
      const listed = inCart();
      // Closed first, so that the drawer takes the focus and the page is not behind a modal dialog.
      ask.close();
      // The cart's own handlers add the line and open the drawer.
      if (listed) document.getElementById('cart-button')?.click();
      else addButton?.click();
    });
    // The page kept for Back must not come back with the panel open.
    window.addEventListener('pagehide', () => ask.close());
  }

  document.addEventListener('cms:updated', () => {
    const next = readProduct();
    if (!next) return;
    const kept = next.variants.find((v) => v.id === selected.id);
    const choice = kept?.available ? kept : defaultVariant(next.variants);
    if (!choice) return;
    product = next;
    selected = choice;
    whatsapp = readWhatsApp();
    // A saved order holds the old number, price and title.
    orders.clear();
    render();
  });

  initBuyBar(root);
  render();
  report('view_item', itemsData([currentLine()]));
}
