// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ADD = {
  variantId: 'v1',
  productHandle: 'creatina',
  title: 'Creatina',
  variantTitle: 'Default Title',
  quantity: 1,
  price: { amount: 10, currency: 'USD' },
};

const IDS = [
  'cart-count',
  'cart-shipping',
  'cart-shipping-text',
  'cart-shipping-fill',
  'cart-notice',
  'cart-lines',
  'cart-empty',
  'cart-sent',
  'cart-sent-ref',
  'cart-sent-lines',
  'cart-sent-more',
  'cart-sent-total',
  'cart-live',
  'cart-undo',
  'cart-undo-text',
  'cart-footer',
  'cart-totals',
  'cart-subtotal-row',
  'cart-subtotal',
  'cart-shipping-value',
  'cart-total',
  'cart-payment-note',
  'cart-note',
];
const BUTTONS = [
  'cart-clear',
  'cart-close',
  'cart-undo-button',
  'cart-restore',
  'cart-checkout',
  'cart-reopen',
  'cart-continue',
];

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
const copy = {
  showSubtotal: false,
  showPaymentNote: true,
  freeShippingRemaining: 'Faltan {remaining}',
  freeShippingDone: 'Envío gratis',
  shippingPendingValue: 'Por confirmar',
  undoRemoved: 'Se quitó {title}',
  undoCleared: 'Se vació',
  undoLabel: 'Deshacer',
  priceChanged: 'Ahora {title} cuesta {price}',
  itemRemoved: 'Sin {title}',
  ariaRemove: 'Quitar {title}',
  ariaDecrease: 'Menos {title}',
  ariaIncrease: 'Más {title}',
  ariaOrderStatus: 'Consultar {ref}',
  orderStatusLabel: 'Consultar',
  ordersHeading: 'Pedidos ({count})',
  unitPriceLabel: '{price} c/u',
  sentTitle: 'Enviado',
  sentSummaryMore: 'y {count} más',
  checkoutUnavailable: 'No disponible',
};

const el = (id: string): HTMLElement => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`no #${id}`);
  return found;
};
const press = (selector: string): void => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`nothing matches ${selector}`);
  found.click();
};

/** The addresses opened in a new tab. Nothing is opened. */
let opened: string[] = [];
const listeners: [string, EventListenerOrEventListenerObject][] = [];

/** Starts a drawer on a fresh page, with a fresh cart store read from storage. */
async function start(
  options: { checkout?: string; phone?: string; twice?: boolean } = {},
) {
  vi.resetModules();
  document.body.className = '';
  document.body.dataset.checkout = options.checkout ?? 'whatsapp';
  document.body.dataset.whatsapp = JSON.stringify({
    ...whatsapp,
    phone: options.phone ?? whatsapp.phone,
  });
  document.body.dataset.cartCopy = JSON.stringify(copy);
  document.body.innerHTML = `
    <button id="add" data-cart-line='${JSON.stringify(ADD)}'></button>
    <button id="cart-button"></button>
    <div id="cart-backdrop"></div>
    <aside id="cart-drawer">
      ${IDS.map((id) => `<div id="${id}"></div>`).join('')}
      ${BUTTONS.map((id) => `<button id="${id}"></button>`).join('')}
      <h3 id="cart-sent-title" tabindex="-1"></h3>
      <span id="cart-checkout-label"></span>
      <div id="cart-orders">
        <button id="cart-orders-toggle"><span id="cart-orders-label"></span></button>
        <ul id="cart-orders-list"></ul>
      </div>
    </aside>`;
  const cart = await import('../cart');
  const { startCartDrawer } = await import('./cart-drawer');
  startCartDrawer();
  if (options.twice) startCartDrawer();
  return cart;
}

beforeEach(() => {
  opened = [];
  localStorage.clear();
  // The price list is not there unless a test serves one.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status: 404 })),
  );
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    opened.push(this.href);
  });
  // The page stays between tests, so what a drawer listens to on it is taken off after each one.
  const add = document.addEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject) => {
      listeners.push([type, listener]);
      add(type, listener);
    },
  );
});

afterEach(() => {
  for (const [type, listener] of listeners.splice(0))
    document.removeEventListener(type, listener);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('startCartDrawer', () => {
  it('adds the line of an add control once, opens the drawer and draws it', async () => {
    const cart = await start({ twice: true });
    press('#add');
    expect(cart.cartLines.get()).toEqual([ADD]);
    expect(document.body.classList.contains('cart-open')).toBe(true);
    expect(el('cart-count').textContent).toBe('1');
    expect(el('cart-shipping-text').textContent).toBe('Faltan $20');
  });

  it('changes the quantity, removes a line and takes the removal back', async () => {
    const cart = await start();
    press('#add');
    press('#cart-lines [data-qty="1"]');
    expect(cart.cartLines.get()[0]?.quantity).toBe(2);
    press('#cart-lines [data-remove]');
    expect(cart.cartLines.get()).toEqual([]);
    expect(el('cart-undo-text').textContent).toBe('Se quitó Creatina');
    expect(document.activeElement).toBe(el('cart-undo-button'));
    press('#cart-undo-button');
    expect(cart.cartLines.get()[0]?.quantity).toBe(2);
    expect(el('cart-undo').hidden).toBe(true);
    expect(document.activeElement).toBe(el('cart-close'));
  });

  it('empties the cart, and the next opening ends the undo', async () => {
    const cart = await start();
    press('#add');
    press('#cart-clear');
    expect(cart.cartLines.get()).toEqual([]);
    expect(el('cart-undo-text').textContent).toBe('Se vació');
    press('#cart-button');
    expect(el('cart-undo').hidden).toBe(true);
  });

  it('sends the order, opens it again, restores it and lists the past orders', async () => {
    const cart = await start();
    press('#add');
    press('#cart-checkout');
    const [order] = cart.lastOrders.get();
    expect(el('cart-sent').hidden).toBe(false);
    expect(el('cart-sent-ref').textContent).toBe(order?.ref);
    expect(document.activeElement).toBe(el('cart-sent-title'));

    press('#cart-reopen');
    expect(opened).toHaveLength(2);
    expect(opened[1]).toBe(opened[0]);
    expect(opened[0]).toMatch(/^https:\/\/wa\.me\//);

    press('#cart-button');
    expect(el('cart-sent').hidden).toBe(true);
    press('#cart-orders-toggle');
    expect(el('cart-orders-list').hidden).toBe(false);
    press('#cart-orders-list [data-reopen]');
    expect(decodeURIComponent(opened[2] ?? '')).toContain(
      `Consulto ${order?.ref}`,
    );
    press('#cart-button');
    expect(el('cart-orders-list').hidden).toBe(true);
  });

  it('brings the cart back from the sent panel', async () => {
    const cart = await start();
    press('#add');
    press('#cart-checkout');
    press('#cart-restore');
    expect(cart.cartLines.get()).toEqual([ADD]);
    expect(cart.lastOrders.get()).toEqual([]);
    expect(el('cart-sent').hidden).toBe(true);
    expect(document.activeElement).toBe(el('cart-close'));
  });

  it('shows why an order cannot be sent and keeps the cart', async () => {
    const cart = await start({ phone: '' });
    press('#add');
    press('#cart-checkout');
    expect(el('cart-note').textContent).toBe('Falta el número');
    expect(cart.cartLines.get()).toEqual([ADD]);
    expect(opened).toEqual([]);
  });

  it('shows why a past order cannot be asked about', async () => {
    localStorage.setItem(
      'biofitpro-orders',
      JSON.stringify([
        { ref: 'BF-1', lines: [ADD], createdAt: Date.now() - 1000 },
      ]),
    );
    await start({ phone: '' });
    press('#cart-button');
    press('#cart-orders-toggle');
    press('#cart-orders-list [data-reopen]');
    expect(el('cart-note').textContent).toBe('Falta el número');
    expect(opened).toEqual([]);
  });

  it('checks the prices against the price list only for a checkout that needs it', async () => {
    const listed = {
      variants: {
        v1: {
          price: { amount: 12, currency: 'USD' },
          available: true,
          title: 'Creatina',
          variantTitle: 'Default Title',
          sku: 's',
        },
      },
    };
    const fetcher = vi.fn(async () => Response.json(listed));
    vi.stubGlobal('fetch', fetcher);

    await start({ checkout: 'shopify' });
    press('#add');
    expect(fetcher).not.toHaveBeenCalled();

    await start();
    press('#cart-button');
    await vi.waitFor(() =>
      expect(el('cart-notice').textContent).toBe(
        'Ahora Creatina cuesta $12.00',
      ),
    );
  });

  it('draws again with the new texts after the preview patches the page', async () => {
    await start();
    press('#add');
    document.body.dataset.cartCopy = JSON.stringify({
      ...copy,
      freeShippingRemaining: 'Solo {remaining}',
    });
    document.dispatchEvent(new Event('cms:updated'));
    expect(el('cart-shipping-text').textContent).toBe('Solo $20');
  });

  it("does not grow the shipping bar from zero again after the preview's patch", async () => {
    vi.stubEnv('CMS_PREVIEW', '1');
    await start();
    press('#add');
    const bar = el('cart-shipping-fill');
    const drawn = bar.style.width;
    const finishedAt: string[] = [];
    bar.getAnimations = () => [
      {
        finish: () => finishedAt.push(bar.style.width),
      } as unknown as Animation,
    ];
    // What the patch does: the built page's empty bar comes back.
    bar.style.width = '0%';
    document.dispatchEvent(new Event('cms:updated'));
    expect(finishedAt).toEqual([drawn]);
    vi.unstubAllEnvs();
  });
});
