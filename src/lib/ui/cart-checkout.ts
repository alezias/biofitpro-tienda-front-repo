/**
 * How the cart drawer sends an order. The drawer knows only `Checkout`, "send this order", which is
 * chosen once at start from the checkout the page names. Each one tells the shopper what happened
 * through the host the drawer gives it.
 */
import { trackOrderSent } from '../analytics/calls';
import type { CartConfig } from '../checkout/browser-config';
import { placeWhatsAppOrder } from '../checkout/order';
import type { CartLine } from '../commerce/types';
import { byId } from './cart-view';
import { type CheckoutUrl, HOSTED_CHECKOUTS } from './hosted-checkouts';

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

/** A checkout on the provider's own site: the shopper is sent there to pay. */
function hostedCheckout(
  host: CheckoutHost,
  load: () => Promise<CheckoutUrl>,
): Checkout {
  // Fetched as the page starts, so it is there by the first press. A failure shows at the press.
  void load().catch(() => {});
  function setPreparing(preparing: boolean): void {
    const { copy } = host.config();
    const button = byId(host.doc, 'cart-checkout') as HTMLButtonElement;
    button.disabled = preparing;
    byId(host.doc, 'cart-checkout-label').textContent = preparing
      ? copy.checkoutPreparing
      : copy.checkoutLabel;
  }
  // Back from the provider's site can bring this page as it was left, with the button still waiting.
  let leaving = false;
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || !leaving) return;
    leaving = false;
    setPreparing(false);
  });
  async function send(lines: CartLine[]): Promise<void> {
    setPreparing(true);
    leaving = true;
    try {
      const checkoutUrl = await load();
      location.href = await checkoutUrl(lines);
    } catch (err) {
      const { copy } = host.config();
      host.showNote(copy.checkoutFailedPrefix + (err as Error).message);
      leaving = false;
      setPreparing(false);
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
  const hosted = HOSTED_CHECKOUTS.get(name ?? '');
  return hosted ? hostedCheckout(host, hosted) : noCheckout(host);
}
