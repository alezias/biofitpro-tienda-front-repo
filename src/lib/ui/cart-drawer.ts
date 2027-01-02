/**
 * What happens in the cart drawer: it wires the drawer's markup (CartDrawer.astro) and the add
 * controls of the page to the saved cart (../cart.ts) and draws the result. The drawing itself is
 * renderCart in cart-view.ts, which takes the lines and the state and reads no saved data.
 */
import { track } from '../analytics';
import { itemsData } from '../analytics/items';
import {
  addLine,
  type CartRemoval,
  cartLines,
  emptyCart,
  forgetExpiredOrders,
  freshOrderByRef,
  freshOrders,
  lastOrders,
  migrateLegacyOrder,
  removeLine,
  restoreLastOrder,
  setQuantity,
  undoRemoval,
} from '../cart';
import { type CartFinding, createCartRefresh } from '../cart-refresh';
import { cartConfigSource, readCartConfig } from '../checkout/browser-config';
import { type OrderLinkKind, orderLinkFor } from '../checkout/order';
import { chooseCheckout, openInNewTab } from './cart-checkout';
import {
  bindClear,
  byId,
  CART_SAMPLE_EVENT,
  type CartSample,
  focusSentTitle,
  lineChange,
  lineFromControl,
  noticeSentences,
  popBadge,
  renderCart,
  showProductInPage,
} from './cart-view';
import { createDrawer } from './drawer';

/** The documents already wired, so a second start adds no listener. */
const wired = new WeakSet<Document>();

/** Starts the cart drawer of the page. Safe to repeat. */
export function startCartDrawer(doc: Document = document): void {
  if (wired.has(doc)) return;
  wired.add(doc);

  // The layout writes the settings and the copy into <body>, so the script never imports them.
  function readSettings() {
    const { data, marks } = cartConfigSource(doc);
    const { whatsapp, copy, switches } = readCartConfig(data);
    const threshold = whatsapp.freeShippingThreshold ?? undefined;
    return { whatsapp, copy, view: { copy, threshold, ...switches, marks } };
  }
  let { whatsapp, copy, view } = readSettings();

  const drawer = createDrawer({
    panel: byId(doc, 'cart-drawer'),
    backdrop: byId(doc, 'cart-backdrop'),
    trigger: byId(doc, 'cart-button'),
    openClass: 'cart-open',
    initialFocus: byId(doc, 'cart-close'),
  });
  const note = byId(doc, 'cart-note');
  // The reference of the order just sent: set from the click until the cart has lines again or the drawer is reopened.
  let sentRef: string | undefined;
  // Whether the older orders are listed. Not saved: every opening of the drawer starts collapsed.
  let ordersExpanded = false;
  // The last line removed or the emptied cart, for "Deshacer". The next change to the cart or the next opening ends it.
  let removal: CartRemoval | undefined;

  // What the check against today's catalog did. It stays until the drawer is opened again or the order is sent.
  let findings: CartFinding[] = [];
  const refreshCart = createCartRefresh();
  // In the CMS preview, what is drawn instead of the cart while one of its texts is edited.
  let sample: CartSample | undefined;

  const checkout = chooseCheckout(doc.body.dataset.checkout, {
    doc,
    config: () => ({ whatsapp, copy }),
    showNote,
    showSent(ref) {
      sentRef = ref;
      findings = [];
      render();
      focusSentTitle(doc);
    },
  });

  function checkPrices(): void {
    if (!checkout.checksPrices) return;
    void refreshCart().then((found) => {
      if (!found.length) return;
      findings = [...findings, ...found];
      render();
    });
  }

  function showNote(message: string): void {
    note.textContent = message;
    note.classList.remove('hidden');
  }

  function render(): void {
    const sampled = import.meta.env.CMS_PREVIEW ? sample?.(view) : undefined;
    if (sampled) {
      renderCart(doc, sampled.lines, sampled.options);
      return;
    }
    const lines = cartLines.get();
    if (lines.length) sentRef = undefined;
    // Written on each draw, so a CMS edit of the note's text shows too.
    const notice = noticeSentences(findings, copy);
    renderCart(doc, lines, {
      ...view,
      lastOrders: freshOrders(),
      sentRef,
      ordersExpanded,
      removal,
      notice: [...notice.keys()],
      noticeFields: notice,
    });
  }

  // Each opening of the drawer starts from the cart: no sent panel, no "Deshacer", the order list collapsed, stale orders gone.
  function startOpening(): void {
    sentRef = undefined;
    ordersExpanded = false;
    removal = undefined;
    findings = [];
    forgetExpiredOrders();
    render();
  }

  // A click on an add control (data-cart-line) adds its line and opens the drawer.
  doc.addEventListener('click', (event) => {
    const control = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-cart-line]',
    );
    if (!control) return;
    startOpening();
    const line = lineFromControl(control);
    addLine(line);
    track('add_to_cart', itemsData([line]));
    popBadge(byId(doc, 'cart-count'));
    drawer.open();
    checkPrices();
  });

  byId(doc, 'cart-close').addEventListener('click', drawer.close);
  byId(doc, 'cart-continue').addEventListener('click', drawer.close);
  bindClear(doc, () => {
    removal = emptyCart();
    render();
  });
  byId(doc, 'cart-undo-button').addEventListener('click', () => {
    if (removal) undoRemoval(removal);
    removal = undefined;
    render();
    byId(doc, 'cart-close').focus();
    checkPrices();
  });

  byId(doc, 'cart-lines').addEventListener('click', (event) => {
    // On the product's own page the link only closes the cart and picks the variant.
    if (showProductInPage(event, cartLines.get())) {
      drawer.close();
      return;
    }
    const change = lineChange(event.target as HTMLElement, cartLines.get());
    if (!change) return;
    if (change.quantity > 0) {
      setQuantity(change.variantId, change.quantity);
      return;
    }
    removal = removeLine(change.variantId);
    render();
    // The button that was pressed is gone with its line.
    byId(doc, 'cart-undo-button').focus();
  });

  byId(doc, 'cart-checkout').addEventListener('click', () => {
    note.classList.add('hidden');
    const lines = cartLines.get();
    if (!lines.length) return;
    checkout.send(lines);
  });

  // Opens WhatsApp with the link of the saved order with this reference, for the given kind.
  function openOrder(ref: string, kind: OrderLinkKind): void {
    note.classList.add('hidden');
    const order = freshOrderByRef(ref);
    if (!order) return;
    try {
      openInNewTab(doc, orderLinkFor(kind, order, whatsapp));
    } catch (err) {
      showNote((err as Error).message);
    }
  }

  // The sent panel sends the order just placed again, in full. A row of the list only asks about its order.
  byId(doc, 'cart-reopen').addEventListener('click', () => {
    if (sentRef !== undefined) openOrder(sentRef, 'sent');
  });
  byId(doc, 'cart-orders').addEventListener('click', (event) => {
    const status = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-reopen]',
    );
    if (status?.dataset.reopen !== undefined)
      openOrder(status.dataset.reopen, 'listed');
  });
  byId(doc, 'cart-orders-toggle').addEventListener('click', () => {
    ordersExpanded = !ordersExpanded;
    render();
  });
  // Restores the order just sent, by its reference; the other saved orders stay.
  byId(doc, 'cart-restore').addEventListener('click', () => {
    const ref = sentRef;
    sentRef = undefined;
    if (ref !== undefined) restoreLastOrder(ref);
    render();
    byId(doc, 'cart-close').focus();
    checkPrices();
  });
  byId(doc, 'cart-button').addEventListener('click', () => {
    startOpening();
    checkPrices();
  });

  // The CMS preview patched the page: its texts may have changed, and the patch emptied what this script drew.
  doc.addEventListener('cms:updated', () => {
    ({ whatsapp, copy, view } = readSettings());
    render();
    // The patch put the built page's empty free-shipping bar back, so the redraw would grow it from zero.
    if (import.meta.env.CMS_PREVIEW) {
      const bar = byId(doc, 'cart-shipping-fill');
      // Reading the animations also starts the one the redraw caused.
      for (const animation of bar.getAnimations?.() ?? []) animation.finish();
    }
  });

  if (import.meta.env.CMS_PREVIEW) {
    doc.addEventListener(CART_SAMPLE_EVENT, (event) => {
      sample = (event as CustomEvent<CartSample | null>).detail ?? undefined;
      render();
    });
  }

  migrateLegacyOrder();
  forgetExpiredOrders();
  cartLines.subscribe(render);
  lastOrders.subscribe(render);
}
