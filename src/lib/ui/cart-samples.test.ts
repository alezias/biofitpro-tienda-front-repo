// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import settings from '../../../anangke.json';
import type { CartLine, Product } from '../commerce/types';
import { CART_TEXT_DEFAULTS, TEXT_DEFAULTS } from '../content-defaults';
import { cartSchema } from '../settings/schemas/cart';
import { CART_SCREENS, cartSampleLines } from './cart-samples';

const analytics = vi.hoisted(() => ({
  track: vi.fn(),
  trackOrderSent: vi.fn(),
}));
vi.mock('../analytics', () => ({ track: analytics.track }));
vi.mock('../analytics/calls', () => ({
  trackOrderSent: analytics.trackOrderSent,
}));

const whatsapp = {
  phone: '0991234567',
  header: 'Pedido',
  orderRefTemplate: 'Ref {ref}',
  orderStatusTemplate: 'Consulto {ref}',
  orderStatusDetailHeading: 'Detalle',
  greetingTemplate: '',
  lineTemplate: '{quantity} {title}',
  lineTemplateNoVariant: '{quantity} {title}',
  totalTemplate: '{total}',
  shippingFreeNote: '',
  shippingPendingNote: '',
  contactTemplate: '',
  contactTemplateNoName: '',
  offersTemplate: '',
  footer: '',
  missingPhoneMessage: 'Falta el número',
  freeShippingThreshold: 30,
  orderPrefix: 'BF',
};

/** A copy whose every text names its field, so a drawn text says where it came from. */
const copy = () => ({
  ...Object.fromEntries(
    [...CART_SCREENS.keys()].map((key) => [key, `texto ${key}`]),
  ),
  ...CART_TEXT_DEFAULTS,
  ...TEXT_DEFAULTS.settings.cart,
  freeShippingRemaining: 'Faltan {remaining}',
  freeShippingDone: 'Envío gratis',
  shippingFreeValue: 'Gratis',
  shippingPendingValue: 'Pendiente',
  unitPriceLabel: '{price} c/u',
  priceChanged: '{title} cuesta {price}',
  itemRemoved: 'Sin {title}',
  undoRemoved: 'Se quitó {title}',
  undoCleared: 'Se vació',
  undoLabel: 'Deshacer',
  ordersHeading: 'Pedidos ({count})',
  orderStatusLabel: 'Consultar',
  sentSummaryMore: 'y {count} más',
  showSubtotal: false,
  showPaymentNote: false,
});

const line = (variantId: string, title: string, amount: number): CartLine => ({
  variantId,
  productHandle: variantId,
  title,
  variantTitle: 'Default Title',
  quantity: 1,
  price: { amount, currency: 'USD' },
});

const OWN = line('own', 'Propio', 10);

const MARKUP = `
  <button id="cart-button" type="button"></button>
  <div id="cart-backdrop"></div>
  <aside id="cart-drawer">
    <span id="cart-count"></span>
    <button id="cart-clear" type="button"></button>
    <button id="cart-close" type="button"></button>
    <div id="cart-shipping"><p id="cart-shipping-text"></p><div id="cart-shipping-fill"></div></div>
    <div id="cart-notice"></div>
    <div id="cart-lines"></div>
    <div id="cart-empty"></div>
    <div id="cart-sent">
      <h3 id="cart-sent-title" tabindex="-1"></h3>
      <p id="cart-sent-ref"></p>
      <ul id="cart-sent-lines"></ul>
      <p id="cart-sent-more"></p>
      <span id="cart-sent-total"></span>
      <button id="cart-restore" type="button"></button>
    </div>
    <p id="cart-live"></p>
    <div id="cart-undo"><p id="cart-undo-text"></p><button id="cart-undo-button" type="button"></button></div>
    <div id="cart-footer">
      <div id="cart-totals">
        <div id="cart-subtotal-row"><span id="cart-subtotal"></span></div>
        <span id="cart-shipping-value"></span>
        <span id="cart-total"></span>
        <p id="cart-payment-note"></p>
      </div>
      <button id="cart-checkout" type="button"><span id="cart-checkout-label"></span></button>
      <button id="cart-reopen" type="button"></button>
      <button id="cart-continue" type="button"></button>
      <div id="cart-orders">
        <button id="cart-orders-toggle" type="button"><span id="cart-orders-label"></span></button>
        <ul id="cart-orders-list"></ul>
      </div>
      <p id="cart-note" class="hidden"></p>
    </div>
  </aside>
  <input id="field" />`;

const el = (id: string): HTMLElement =>
  document.getElementById(id) as HTMLElement;

const shown = (selector: string): boolean =>
  Array.from(document.querySelectorAll(selector)).some(
    (found) => !found.closest('[hidden], .hidden'),
  );

const marked = (key: string): string => `[data-cms="settings/cart#${key}"]`;

/**
 * What must be on screen for each field: the marked text the script draws, or for a text the page
 * itself holds, the part of the drawer it stands in.
 */
const WHERE: Record<string, string> = {
  title: '#cart-drawer',
  clearLabel: '#cart-clear',
  priceChanged: marked('priceChanged'),
  itemRemoved: marked('itemRemoved'),
  unitPriceLabel: marked('unitPriceLabel'),
  undoRemoved: marked('undoRemoved'),
  undoLabel: marked('undoLabel'),
  freeShippingRemaining: marked('freeShippingRemaining'),
  showSubtotal: '#cart-totals',
  subtotalLabel: '#cart-subtotal-row',
  shippingLabel: '#cart-totals',
  shippingPendingValue: marked('shippingPendingValue'),
  totalLabel: '#cart-totals',
  showPaymentNote: '#cart-totals',
  paymentNote: '#cart-payment-note',
  checkoutLabel: '#cart-checkout',
  continueLabel: '#cart-continue',
  ordersHeading: marked('ordersHeading'),
  orderStatusLabel: marked('orderStatusLabel'),
  freeShippingDone: marked('freeShippingDone'),
  shippingFreeValue: marked('shippingFreeValue'),
  emptyLine1: '#cart-empty',
  emptyLine2: '#cart-empty',
  emptyButtonLabel: '#cart-empty',
  undoCleared: marked('undoCleared'),
  sentTitle: '#cart-sent-title',
  sentSummaryMore: marked('sentSummaryMore'),
  sentBody: '#cart-sent',
  sentReopenLabel: '#cart-reopen',
  sentRestoreLabel: '#cart-restore',
};

const listeners: [string, EventListenerOrEventListenerObject, unknown][] = [];

/** The preview page with its scripts started, and the owner's own cart holding `own`. */
async function start(own: CartLine[] = []) {
  vi.resetModules();
  vi.stubEnv('CMS_PREVIEW', '1');
  document.body.className = '';
  document.body.dataset.checkout = 'whatsapp';
  document.body.innerHTML = `${MARKUP}<div id="cart-preview-data" hidden></div>`;
  const data = el('cart-preview-data');
  data.dataset.whatsapp = JSON.stringify(whatsapp);
  data.dataset.cartCopy = JSON.stringify(copy());
  data.dataset.samples = JSON.stringify([
    line('a', 'Creatina', 12),
    line('b', 'Glutamina', 8),
  ]);
  const cart = await import('../cart');
  cart.cartLines.set(own);
  const { startCartDrawer } = await import('./cart-drawer');
  const { startPreviewReveal } = await import('./preview-reveal');
  startCartDrawer();
  startPreviewReveal();
  el('field').focus();
  return cart;
}

function reveal(path?: string, key = 'settings/cart') {
  const detail =
    path === undefined ? {} : { document: key, path, waitUntil: vi.fn() };
  document.dispatchEvent(new CustomEvent('cms:reveal', { detail }));
  return detail;
}

let open: ReturnType<typeof vi.fn>;
let linkClicks: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  localStorage.clear();
  analytics.track.mockClear();
  analytics.trackOrderSent.mockClear();
  open = vi.fn();
  vi.stubGlobal('open', open);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status: 404 })),
  );
  linkClicks = vi.fn<() => void>();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(linkClicks);
  const add = document.addEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (type, listener, options) => {
      listeners.push([type, listener, options]);
      add(type, listener, options);
    },
  );
});

afterEach(() => {
  for (const [type, listener, options] of listeners.splice(0))
    document.removeEventListener(type, listener, options as boolean);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('CART_SCREENS', () => {
  it('has a screen for each field the cart form shows, in the order of the form', () => {
    const hints = new Map<string, object>(Object.entries(settings.uiHints));
    const fields = Object.keys(cartSchema().shape).filter(
      (key) =>
        key !== 'kind' && !('hidden' in (hints.get(`settings.${key}`) ?? {})),
    );
    expect([...CART_SCREENS.keys()]).toEqual(fields);
    const screens = [...CART_SCREENS.values()];
    expect(screens.filter((s, i) => s !== screens[i - 1])).toEqual([
      'under',
      'over',
      'empty',
      'sent',
    ]);
  });
});

describe('a cart text edited in the preview', () => {
  it.each([...CART_SCREENS.keys()])(
    'shows %s with an empty cart and with a full one',
    async (field) => {
      for (const own of [[], [OWN]]) {
        localStorage.clear();
        await start(own);
        const { waitUntil } = reveal(field) as { waitUntil: unknown };
        expect(shown(WHERE[field] as string)).toBe(true);
        expect(document.body.classList.contains('cart-open')).toBe(true);
        expect(document.activeElement).toBe(el('field'));
        expect(waitUntil).toHaveBeenCalledWith(expect.any(Promise));
      }
    },
  );

  it('draws the sent screen with four lines, so the rest are counted', async () => {
    await start();
    reveal('sentSummaryMore');
    expect(el('cart-sent-lines').children).toHaveLength(3);
    expect(el('cart-sent-more').textContent).toBe('y 1 más');
  });

  it('gives the own cart back when another text, or none, is edited, and saves nothing', async () => {
    const cart = await start([OWN]);
    const stored = JSON.stringify(localStorage);
    for (const leave of [
      () => reveal(),
      () => reveal('brand', 'settings/header'),
      () => reveal('ariaClose'),
    ]) {
      reveal('orderStatusLabel');
      expect(el('cart-lines').textContent).toContain('Creatina');
      leave();
      expect(el('cart-lines').textContent).toContain('Propio');
      expect(el('cart-lines').textContent).not.toContain('Creatina');
      expect(el('cart-orders').hidden).toBe(true);
    }
    expect(cart.cartLines.get()).toEqual([OWN]);
    expect(JSON.stringify(localStorage)).toBe(stored);
  });

  it('draws the sample again from the new texts after a patch, and over a cart change', async () => {
    const cart = await start();
    reveal('checkoutLabel');
    reveal('ordersHeading');
    el('cart-preview-data').dataset.cartCopy = JSON.stringify({
      ...copy(),
      ordersHeading: 'Antes ({count})',
    });
    document.dispatchEvent(new Event('cms:updated'));
    expect(el('cart-orders-label').textContent).toBe('Antes (1)');
    cart.cartLines.set([OWN]);
    expect(el('cart-lines').textContent).toContain('Creatina');
    expect(el('cart-lines').textContent).not.toContain('Propio');
  });

  it.each([
    ['unitPriceLabel', '#cart-checkout'],
    ['unitPriceLabel', '#cart-clear'],
    ['unitPriceLabel', '#cart-lines [data-qty="1"]'],
    ['unitPriceLabel', '#cart-lines [data-remove]'],
    ['unitPriceLabel', '#cart-undo-button'],
    ['unitPriceLabel', '#cart-orders [data-reopen]'],
    ['unitPriceLabel', '#cart-orders-toggle'],
    ['sentTitle', '#cart-reopen'],
    ['sentTitle', '#cart-restore'],
  ])(
    'on the screen of %s, a click on %s does nothing at all',
    async (field, button) => {
      const cart = await start([OWN]);
      reveal(field);
      const drawn = el('cart-drawer').innerHTML;
      const stored = JSON.stringify(localStorage);
      document.querySelector<HTMLElement>(button)?.click();
      expect(el('cart-drawer').innerHTML).toBe(drawn);
      expect(JSON.stringify(localStorage)).toBe(stored);
      expect(cart.cartLines.get()).toEqual([OWN]);
      expect(cart.lastOrders.get()).toEqual([]);
      expect(open).not.toHaveBeenCalled();
      expect(linkClicks).not.toHaveBeenCalled();
      expect(analytics.track).not.toHaveBeenCalled();
      expect(analytics.trackOrderSent).not.toHaveBeenCalled();
    },
  );

  it.each(['#cart-close', '#cart-continue', '#cart-button'])(
    'ends the sample on a click on %s',
    async (button) => {
      await start([OWN]);
      reveal('title');
      document.querySelector<HTMLElement>(button)?.click();
      expect(el('cart-lines').textContent).toContain('Propio');
    },
  );
});

describe('cartSampleLines', () => {
  const product = (id: string, amount: number, available = true) =>
    ({
      handle: id,
      title: id,
      sku: id,
      images: [],
      variants: [
        {
          id,
          sku: id,
          title: '',
          price: { amount, currency: 'USD' },
          available,
        },
      ],
    }) as unknown as Product;

  it('starts with the dearest product whose two units stay under the amount, and skips the sold out', () => {
    const lines = cartSampleLines(
      [
        product('caro', 40),
        product('medio', 14),
        product('agotado', 14.5, false),
        product('barato', 5),
        product('mitad', 15),
      ],
      30,
    );
    expect(lines.map((l) => l.variantId)).toEqual([
      'medio',
      'barato',
      'mitad',
      'caro',
    ]);
  });

  it('starts with the cheapest when none stays under, and gives nothing with nothing to sell', () => {
    expect(
      cartSampleLines([product('b', 40), product('a', 20)], 30)[0]?.variantId,
    ).toBe('a');
    expect(cartSampleLines([product('a', 1, false)], 30)).toEqual([]);
  });
});
