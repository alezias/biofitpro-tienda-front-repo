/**
 * How the cart drawer sends an order. The drawer knows only `Checkout`, "send this order", which is
 * chosen once at start from the checkout the page names. Each one tells the shopper what happened
 * through the host the drawer gives it.
 */
import { trackOrderSent } from '../analytics/calls';
import type { CartConfig } from '../checkout/browser-config';
import { placeWhatsAppOrder } from '../checkout/order';
import { shopifyCheckoutUrl } from '../checkout/shopify-cart';
import type { CartLine } from '../commerce/types';
import { byId } from './cart-view';

/** What a checkout needs from the drawer. */
export interface CheckoutHost {
  doc: Document;
  /** The settings and the copy as they are now; the CMS preview can change them. */
  config(): Pick<CartConfig, 'whatsapp' | 'copy'>;
  /** Shows a message under the drawer's buttons. */
  showNote(message: string): void;
  /** Shows the sent panel for the order with this reference. */
  showSent(ref: string): void;
}

export interface Checkout {
  /**
   * Whether the saved prices are checked against today's catalog. A checkout that prices the order
   * itself needs no check.
   */
  checksPrices: boolean;
  send(lines: CartLine[]): void;
}

/** Opens an address in a new tab, through a link, without giving it access to this page. */
export function openInNewTab(doc: Document, url: string): void {
  const link = doc.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.click();
}

function whatsAppCheckout(host: CheckoutHost): Checkout {
  return {
    checksPrices: true,
    send(lines) {
      let placed: { ref: string; url: string };
      try {
        placed = placeWhatsAppOrder(lines, host.config().whatsapp);
      } catch (err) {
        host.showNote((err as Error).message);
        return;
      }
      openInNewTab(host.doc, placed.url);
      // Counted here and not where a saved order is reopened: a reopen is not a new order.
      trackOrderSent(lines);
      host.showSent(placed.ref);
    },
  };
}

function shopifyCheckout(host: CheckoutHost): Checkout {
  async function send(lines: CartLine[]): Promise<void> {
    const button = byId(host.doc, 'cart-checkout') as HTMLButtonElement;
    const label = byId(host.doc, 'cart-checkout-label');
    button.disabled = true;
    label.textContent = host.config().copy.checkoutPreparing;
    try {
      location.href = await shopifyCheckoutUrl(lines, {
        domain: import.meta.env.PUBLIC_SHOPIFY_DOMAIN ?? '',
        token: import.meta.env.PUBLIC_SHOPIFY_STOREFRONT_TOKEN ?? '',
      });
    } catch (err) {
      const { copy } = host.config();
      host.showNote(copy.checkoutFailedPrefix + (err as Error).message);
      button.disabled = false;
      label.textContent = copy.checkoutLabel;
    }
  }
  return {
    checksPrices: false,
    send(lines) {
      void send(lines);
    },
  };
}

function noCheckout(host: CheckoutHost): Checkout {
  return {
    checksPrices: false,
    send() {
      host.showNote(host.config().copy.checkoutUnavailable);
    },
  };
}

/** The checkout with this name. Any other name gives one that says ordering is not available. */
export function chooseCheckout(
  name: string | undefined,
  host: CheckoutHost,
): Checkout {
  if (name === 'whatsapp') return whatsAppCheckout(host);
  if (name === 'shopify') return shopifyCheckout(host);
  return noCheckout(host);
}
