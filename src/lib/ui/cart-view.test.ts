// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addLine,
  cartLines,
  clearCart,
  type LastOrder,
  setQuantity,
} from '../cart';
import type { CartCopy } from '../checkout/browser-config';
import type { CartLine } from '../commerce/types';
import {
  bindClear,
  byId,
  cartTotals,
  focusSentTitle,
  hideUnitPricesThatDoNotFit,
  lineChange,
  lineFromControl,
  lineHtml,
  orderTime,
  popBadge,
  renderCart,
  unitPriceFitsNameLine,
} from './cart-view';

/** The values of the cart settings file. */
const copy: CartCopy = {
  title: 'Tu carrito',
  ariaDrawer: 'Carrito de compras',
  clearLabel: 'Vaciar',
  ariaClear: 'Vaciar carrito',
  ariaClose: 'Cerrar carrito',
  ariaRemove: 'Quitar {title} del carrito',
  ariaDecrease: 'Reducir cantidad',
  ariaIncrease: 'Aumentar cantidad',
  emptyLine1: 'Tu carrito está vacío.',
  emptyLine2: 'Envío gratis desde {threshold}.',
  freeShippingDone: '¡Genial! Tu envío es gratis',
  freeShippingRemaining: 'Faltan {remaining} para envío gratis',
  unitPriceLabel: '{price} c/u',
  subtotalLabel: 'Subtotal',
  shippingLabel: 'Envío',
  shippingFreeValue: 'Gratis',
  shippingPendingValue: 'Se confirma por WhatsApp',
  totalLabel: 'Total',
  checkoutLabel: 'Enviar pedido por WhatsApp',
  continueLabel: 'Seguir comprando',
  paymentNote:
    'Pago en efectivo, transferencia o tarjeta ({surcharge}% adicional).',
  checkoutPreparing: 'Preparando pedido…',
  checkoutFailedPrefix: 'No se pudo completar el pedido: ',
  checkoutUnavailable: 'El pedido no está disponible en este momento.',
  sentTitle: '¡Pedido listo en WhatsApp!',
  sentBody:
    'Envía el mensaje en WhatsApp y te confirmamos stock, envío y pago por ese chat.',
  sentReopenLabel: 'Abrir WhatsApp de nuevo',
  sentRestoreLabel: '¿No lo enviaste? Recuperar mi carrito',
  lastOrderNote: 'Último pedido {ref} · {time}',
  earlierOrderNote: 'Pedido {ref} · {time}',
  orderStatusLabel: 'Consultar pedido',
  ariaOrderStatus: 'Consultar pedido {ref} por WhatsApp',
  moreOrdersLabel: 'Ver {count} más',
  fewerOrdersLabel: 'Ver menos',
};
const view = {
  copy,
  threshold: 30,
  showSubtotal: false,
  showPaymentNote: true,
};

const MARKUP = `
  <span id="cart-count" class="hidden"></span>
  <button id="cart-clear" type="button" class="hidden"></button>
  <button id="cart-close" type="button"></button>
  <div id="cart-shipping"><p id="cart-shipping-text"></p><div id="cart-shipping-fill" style="width: 0%"></div></div>
  <div id="cart-lines"></div>
  <div id="cart-sent" hidden><h3 id="cart-sent-title" tabindex="-1"></h3><p id="cart-sent-ref"></p></div>
  <p id="cart-live" role="status"></p>
  <div id="cart-totals">
    <div id="cart-subtotal-row"><span id="cart-subtotal"></span></div>
    <span id="cart-shipping-value"></span>
    <span id="cart-total"></span>
    <p id="cart-payment-note"></p>
  </div>
  <button id="cart-checkout" type="button"></button>
  <button id="cart-reopen" type="button" hidden></button>
  <button id="cart-continue" type="button"></button>
  <button id="cart-restore" type="button" hidden></button>
  <div id="cart-orders" hidden>
    <div id="cart-orders-latest">
      <span id="cart-order-note-0"></span>
      <button id="cart-orders-latest-open" type="button">Consultar pedido</button>
      <button id="cart-orders-toggle" type="button" aria-expanded="false" aria-controls="cart-orders-more" hidden></button>
    </div>
    <div id="cart-orders-more" hidden></div>
  </div>`;

const line = (
  variantId: string,
  price: number,
  quantity = 1,
  title = 'Whey',
): CartLine => ({
  variantId,
  productHandle: 'whey',
  title,
  variantTitle: 'Chocolate',
  price: { amount: price, currency: 'USD' },
  quantity,
});

const text = (id: string) => byId(document, id).textContent;
const show = () => renderCart(document, cartLines.get(), view);

describe('cartTotals', () => {
  it('totals an empty cart as nothing sold, in dollars, with the whole threshold still to go', () => {
    expect(cartTotals([], 30)).toEqual({
      count: 0,
      subtotal: 0,
      currency: 'USD',
      free: false,
      remaining: 30,
      progress: 0,
    });
  });

  it('counts the quantities and adds up price times quantity', () => {
    expect(cartTotals([line('a', 19, 2), line('b', 5.5, 3)], 30)).toEqual({
      count: 5,
      subtotal: 54.5,
      currency: 'USD',
      free: true,
      remaining: 0,
      progress: 1,
    });
  });

  it('reports the money still missing and the share reached below the threshold', () => {
    expect(cartTotals([line('a', 19)], 30)).toEqual({
      count: 1,
      subtotal: 19,
      currency: 'USD',
      free: false,
      remaining: 11,
      progress: 19 / 30,
    });
  });

  it('takes the currency of the first line', () => {
    const euro = { ...line('a', 10), price: { amount: 10, currency: 'EUR' } };
    expect(cartTotals([euro], 30).currency).toBe('EUR');
  });
});

describe('byId', () => {
  it('returns the element with that id', () => {
    document.body.innerHTML = '<p id="pago">Hola</p>';
    expect(byId(document, 'pago').textContent).toBe('Hola');
  });

  it('throws at once, naming the missing id, when the drawer markup lacks it', () => {
    document.body.innerHTML = '';
    expect(() => byId(document, 'cart-count')).toThrow(
      new Error('The cart drawer has no #cart-count'),
    );
  });
});

describe('cart drawer view', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it('shows an empty cart with the threshold, the pending shipping and a disabled checkout', () => {
    show();
    expect(byId(document, 'cart-count').classList.contains('hidden')).toBe(
      true,
    );
    expect(byId(document, 'cart-lines').textContent).toContain(
      'Envío gratis desde $30.',
    );
    expect(text('cart-shipping-text')).toBe('Faltan $30 para envío gratis');
    expect(text('cart-shipping-value')).toBe('Se confirma por WhatsApp');
    expect(
      (byId(document, 'cart-checkout') as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('adds lines: the count, subtotal, total and the bar fraction', () => {
    addLine(line('a', 19));
    addLine(line('b', 5, 2, 'Creatina'));
    show();
    expect(text('cart-count')).toBe('3');
    expect(byId(document, 'cart-count').classList.contains('hidden')).toBe(
      false,
    );
    expect(text('cart-subtotal')).toBe('$29.00');
    expect(text('cart-total')).toBe('$29.00');
    expect(text('cart-shipping-text')).toBe('Faltan $1 para envío gratis');
    expect(byId(document, 'cart-shipping-fill').style.width).toBe('97%');
    expect(
      byId(document, 'cart-lines').querySelectorAll('[data-line]'),
    ).toHaveLength(2);
  });

  it('changes a quantity and shows the free shipping once the threshold is reached', () => {
    addLine(line('a', 19));
    addLine(line('b', 5, 2, 'Creatina'));
    setQuantity('a', 3);
    show();
    expect(text('cart-subtotal')).toBe('$67.00');
    expect(text('cart-shipping-value')).toBe('Gratis');
    expect(text('cart-shipping-text')).toBe('¡Genial! Tu envío es gratis');
    expect(byId(document, 'cart-shipping-fill').style.width).toBe('100%');
  });

  it('removes a line and drops its quantity from the count', () => {
    addLine(line('a', 19));
    addLine(line('b', 5, 2, 'Creatina'));
    setQuantity('b', 0);
    show();
    expect(text('cart-count')).toBe('1');
    expect(
      byId(document, 'cart-lines').querySelectorAll('[data-line]'),
    ).toHaveLength(1);
    expect(text('cart-total')).toBe('$19.00');
  });

  it('crosses the threshold at exactly $30 and stays pending one cent below', () => {
    addLine(line('a', 29.99));
    show();
    expect(text('cart-shipping-value')).toBe('Se confirma por WhatsApp');
    addLine(line('b', 0.01));
    show();
    expect(text('cart-shipping-value')).toBe('Gratis');
    expect(cartTotals(cartLines.get(), 30).free).toBe(true);
  });

  it('writes a title with markup as text, not as elements', () => {
    addLine(line('a', 19, 1, '<img src=x onerror="alert(1)">'));
    show();
    expect(byId(document, 'cart-lines').querySelector('img')).toBeNull();
    expect(text('cart-lines')).toContain('<img src=x');
  });

  it('shows the clear button only with lines and empties the cart, storage and badge on click', () => {
    const unsubscribe = cartLines.subscribe(show);
    try {
      bindClear(document, clearCart);
      show();
      expect(byId(document, 'cart-clear').classList.contains('hidden')).toBe(
        true,
      );

      addLine(line('a', 19));
      expect(byId(document, 'cart-clear').classList.contains('hidden')).toBe(
        false,
      );

      byId(document, 'cart-clear').click();
      expect(cartLines.get()).toEqual([]);
      expect(localStorage.getItem('biofitpro-cart')).toBe('[]');
      expect(text('cart-count')).toBe('0');
      expect(byId(document, 'cart-count').classList.contains('hidden')).toBe(
        true,
      );
      expect(byId(document, 'cart-clear').classList.contains('hidden')).toBe(
        true,
      );
      expect(document.activeElement).toBe(byId(document, 'cart-close'));
    } finally {
      unsubscribe();
    }
  });

  it('shows the empty message as one paragraph with a line break, and a zero subtotal and bar', () => {
    show();
    const paragraph = byId(document, 'cart-lines').querySelector('p');
    expect(paragraph?.className).toBe(
      'py-16 text-center text-[15px] text-ink-muted',
    );
    expect(paragraph?.textContent).toBe(
      'Tu carrito está vacío.Envío gratis desde $30.',
    );
    expect(paragraph?.querySelectorAll('br')).toHaveLength(1);
    expect(text('cart-subtotal')).toBe('$0.00');
    expect(text('cart-total')).toBe('$0.00');
    expect(byId(document, 'cart-shipping-fill').style.width).toBe('0%');
  });

  it('lists the lines in cart order, with no text between the rows', () => {
    addLine(line('a', 19));
    addLine(line('b', 5, 2, 'Creatina'));
    show();
    const box = byId(document, 'cart-lines');
    expect(
      [...box.querySelectorAll('[data-line]')].map((row) =>
        row.getAttribute('data-line'),
      ),
    ).toEqual(['a', 'b']);
    expect(box.textContent).not.toContain(',');
  });
});

/** 10:42 local time on 19 December 2026, so the shown time does not depend on the machine's zone. */
const at = (hour: number, minute: number): number =>
  new Date(2026, 11, 19, hour, minute).getTime();
const order = (ref = 'BF-1219-K7QX', createdAt = at(10, 42)): LastOrder => ({
  ref,
  lines: [line('a', 19)],
  createdAt,
});
const isHidden = (id: string) => byId(document, id).hidden;
const SENT_PARTS = ['cart-sent', 'cart-reopen', 'cart-restore'];
const CART_PARTS = [
  'cart-shipping',
  'cart-lines',
  'cart-totals',
  'cart-checkout',
];
const three = [
  order('BF-1219-K7QX', at(11, 5)),
  order('BF-1219-M4TR', at(9, 40)),
  order('BF-1218-Q2HW', at(18, 12)),
];
const rows = (id: string) => [
  ...byId(document, id).querySelectorAll('[data-order]'),
];
const refsIn = (id: string) =>
  rows(id).map((row) => row.getAttribute('data-order'));

/** The reference the newest order's reopen button opens, or undefined when it has none. */
const latestRef = () =>
  byId(document, 'cart-orders-latest-open').dataset.reopen;

describe('orderTime', () => {
  it.each([
    [9, 5, '09:05'],
    [0, 5, '00:05'],
    [12, 0, '12:00'],
    [13, 7, '13:07'],
    [23, 59, '23:59'],
  ])('writes %i:%i as %s in 24 hours with two digits', (hour, minute, text) => {
    expect(orderTime(at(hour, minute))).toBe(text);
  });

  it('uses the given time zone', () => {
    const utc = Date.UTC(2026, 11, 19, 15, 30);
    expect(orderTime(utc, 'UTC')).toBe('15:30');
    expect(orderTime(utc, 'America/Guayaquil')).toBe('10:30');
  });
});

describe('cart drawer view after an order was sent', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  const sent = { ...view, lastOrders: [order()], sentRef: 'BF-1219-K7QX' };

  it('shows the sent panel, with the reference, in place of the bar, the lines, the totals and the checkout button', () => {
    renderCart(document, [], sent);
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(false);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(true);
    expect(text('cart-sent-ref')).toBe('BF-1219-K7QX');
  });

  it('shows no order list on the sent screen when the order just sent is the only one', () => {
    renderCart(document, [], sent);
    expect(isHidden('cart-orders')).toBe(true);
    expect(text('cart-order-note-0')).toBe('');
    expect(latestRef()).toBeUndefined();
    expect(text('cart-orders-more')).toBe('');
    expect(isHidden('cart-orders-toggle')).toBe(true);
    expect(isHidden('cart-orders-more')).toBe(true);
  });

  it('lists the one other order in a single row with the earlier note and its own status button, and no toggle', () => {
    renderCart(document, [], {
      ...sent,
      lastOrders: three.slice(0, 2),
      sentRef: 'BF-1219-K7QX',
    });
    expect(isHidden('cart-orders')).toBe(false);
    expect(byId(document, 'cart-order-note-0').innerHTML).toBe(
      'Pedido <strong class="font-bold text-ink">BF-1219-M4TR</strong> · 09:40',
    );
    expect(latestRef()).toBe('BF-1219-M4TR');
    const open = byId(document, 'cart-orders-latest-open');
    expect(open.getAttribute('aria-label')).toBe(
      'Consultar pedido BF-1219-M4TR por WhatsApp',
    );
    expect(open.textContent).toBe('Consultar pedido');
    expect(isHidden('cart-orders-toggle')).toBe(true);
    expect(isHidden('cart-orders-more')).toBe(true);
    expect(text('cart-orders-more')).toBe('');
    expect(text('cart-orders')).not.toContain('BF-1219-K7QX');
  });

  it('lists two other orders collapsed: the first row, and "Ver 1 más"', () => {
    renderCart(document, [], { ...sent, lastOrders: three });
    expect(isHidden('cart-orders')).toBe(false);
    expect(latestRef()).toBe('BF-1219-M4TR');
    expect(isHidden('cart-orders-more')).toBe(true);
    const toggle = byId(document, 'cart-orders-toggle');
    expect(toggle.hidden).toBe(false);
    expect(toggle.textContent).toBe('Ver 1 más');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('cart-orders-more');
  });

  it('lists two other orders expanded: the second row opens and the toggle reads "Ver menos"', () => {
    renderCart(document, [], {
      ...sent,
      lastOrders: three,
      ordersExpanded: true,
    });
    expect(latestRef()).toBe('BF-1219-M4TR');
    expect(isHidden('cart-orders-more')).toBe(false);
    expect(refsIn('cart-orders-more')).toEqual(['BF-1218-Q2HW']);
    expect(byId(document, 'cart-order-note-1').innerHTML).toBe(
      'Pedido <strong class="font-bold text-ink">BF-1218-Q2HW</strong> · 18:12',
    );
    const more = byId(document, 'cart-orders-more').querySelector('button');
    expect(more?.getAttribute('aria-label')).toBe(
      'Consultar pedido BF-1218-Q2HW por WhatsApp',
    );
    expect(more?.textContent).toBe('Consultar pedido');
    const toggle = byId(document, 'cart-orders-toggle');
    expect(toggle.textContent).toBe('Ver menos');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('counts the toggle from the other orders only', () => {
    renderCart(document, [], {
      ...sent,
      lastOrders: [order('BF-1219-AAAA'), ...three],
    });
    expect(text('cart-orders-toggle')).toBe('Ver 2 más');
  });

  it('never lists the order just sent, even when it is the newest or in the middle', () => {
    for (const sentRef of three.map((o) => o.ref)) {
      renderCart(document, [], {
        ...sent,
        lastOrders: three,
        sentRef,
        ordersExpanded: true,
      });
      const listed = [latestRef(), ...refsIn('cart-orders-more')];
      expect(listed).toHaveLength(2);
      expect(listed).not.toContain(sentRef);
      expect(text('cart-sent-ref')).toBe(sentRef);
    }
  });

  it('keeps the order list in the sent view after every row but the sent one, in order', () => {
    renderCart(document, [], {
      ...sent,
      lastOrders: three,
      sentRef: 'BF-1219-M4TR',
      ordersExpanded: true,
    });
    expect([latestRef(), ...refsIn('cart-orders-more')]).toEqual([
      'BF-1219-K7QX',
      'BF-1218-Q2HW',
    ]);
  });

  it('uses the earlier note on every sent-view row, the first included, never "Último pedido"', () => {
    renderCart(document, [], {
      ...sent,
      lastOrders: three,
      sentRef: 'BF-1218-Q2HW',
      ordersExpanded: true,
    });
    expect(text('cart-order-note-0')).toBe('Pedido BF-1219-K7QX · 11:05');
    expect(text('cart-order-note-1')).toBe('Pedido BF-1219-M4TR · 09:40');
    expect(text('cart-orders')).not.toContain('Último');
  });

  it('writes the references of the other orders as text, never as markup', () => {
    renderCart(document, [], {
      ...sent,
      lastOrders: [
        order('BF-1219-K7QX'),
        order('<img src=x onerror="alert(1)">'),
        order('"><b>x</b>'),
      ],
      ordersExpanded: true,
    });
    const box = byId(document, 'cart-orders');
    expect(box.querySelector('img')).toBeNull();
    expect(box.querySelector('b')).toBeNull();
    expect(text('cart-order-note-0')).toBe(
      'Pedido <img src=x onerror="alert(1)"> · 10:42',
    );
    expect(text('cart-order-note-1')).toBe('Pedido "><b>x</b> · 10:42');
  });

  it('keeps the live region, the reference and the panel as they are with other orders listed', () => {
    renderCart(document, [], { ...sent, lastOrders: three });
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(false);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(true);
    expect(text('cart-live')).toBe('¡Pedido listo en WhatsApp! BF-1219-K7QX');
    expect(text('cart-sent-ref')).toBe('BF-1219-K7QX');
  });

  it('goes back to "Último pedido" first, with all the orders, in the normal view', () => {
    renderCart(document, [], { ...sent, lastOrders: three });
    renderCart(document, [], {
      ...view,
      lastOrders: three,
      ordersExpanded: true,
    });
    expect(text('cart-order-note-0')).toBe(
      'Último pedido BF-1219-K7QX · 11:05',
    );
    expect(latestRef()).toBe('BF-1219-K7QX');
    expect(refsIn('cart-orders-more')).toEqual([
      'BF-1219-M4TR',
      'BF-1218-Q2HW',
    ]);
    expect(text('cart-orders-toggle')).toBe('Ver menos');
  });

  it('shows the badge at zero: hidden, with the count 0', () => {
    renderCart(document, [], sent);
    expect(text('cart-count')).toBe('0');
    expect(byId(document, 'cart-count').classList.contains('hidden')).toBe(
      true,
    );
  });

  it('announces the title and the reference in the live region', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order('BF-0101-AAAA')],
      sentRef: 'BF-0101-AAAA',
    });
    expect(text('cart-live')).toBe('¡Pedido listo en WhatsApp! BF-0101-AAAA');
  });

  it('shows the order just sent, by reference, not the newest one', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: three,
      sentRef: 'BF-1219-M4TR',
    });
    expect(text('cart-sent-ref')).toBe('BF-1219-M4TR');
    expect(text('cart-live')).toBe('¡Pedido listo en WhatsApp! BF-1219-M4TR');
  });

  it('moves focus to the title of the sent panel', () => {
    renderCart(document, [], sent);
    focusSentTitle(document);
    expect(document.activeElement).toBe(byId(document, 'cart-sent-title'));
  });

  it('shows the cart, and the order list, once the cart has lines again', () => {
    addLine(line('a', 19));
    renderCart(document, cartLines.get(), sent);
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
    expect(isHidden('cart-orders')).toBe(false);
    expect(text('cart-live')).toBe('');
  });

  it('shows no sent panel when the reference is not among the saved orders', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order()],
      sentRef: 'BF-0000-NONE',
    });
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
    expect(text('cart-live')).toBe('');
    expect(text('cart-sent-ref')).toBe('');
    expect(isHidden('cart-orders')).toBe(false);
  });

  it('shows no sent panel when there are no orders at all', () => {
    renderCart(document, [], { ...view, sentRef: 'BF-1219-K7QX' });
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
  });

  it('hides the sent panel again when the view is shown without a sent reference', () => {
    renderCart(document, [], sent);
    renderCart(document, [], { ...view, lastOrders: [order()] });
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
    expect(text('cart-live')).toBe('');
    expect(text('cart-sent-ref')).toBe('');
    expect(isHidden('cart-orders')).toBe(false);
  });
});

describe('cart drawer view with recent orders', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it('shows the newest order as one row: note with the reference in bold and the time, and its reopen button', () => {
    renderCart(document, [], { ...view, lastOrders: [order()] });
    expect(isHidden('cart-orders')).toBe(false);
    const note = byId(document, 'cart-order-note-0');
    expect(note.innerHTML).toBe(
      'Último pedido <strong class="font-bold text-ink">BF-1219-K7QX</strong> · 10:42',
    );
    expect(latestRef()).toBe('BF-1219-K7QX');
    expect(
      byId(document, 'cart-orders-latest-open').getAttribute('aria-label'),
    ).toBe('Consultar pedido BF-1219-K7QX por WhatsApp');
  });

  it('gives each row its own accessible name, escaped, and drops the name when the order goes', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order('R"1'), order('R"2" x=y')],
      ordersExpanded: true,
    });
    expect(
      byId(document, 'cart-orders-latest-open').getAttribute('aria-label'),
    ).toBe('Consultar pedido R"1 por WhatsApp');
    const older = byId(document, 'cart-orders-more').querySelector('button');
    expect(older?.getAttribute('aria-label')).toBe(
      'Consultar pedido R"2" x=y por WhatsApp',
    );
    expect(older?.outerHTML).toContain(
      'aria-label="Consultar pedido R&quot;2&quot; x=y por WhatsApp"',
    );
    renderCart(document, [], view);
    expect(
      byId(document, 'cart-orders-latest-open').hasAttribute('aria-label'),
    ).toBe(false);
  });

  it('shows it with lines in the cart, next to the lines and totals', () => {
    addLine(line('a', 19));
    renderCart(document, cartLines.get(), { ...view, lastOrders: [order()] });
    expect(isHidden('cart-orders')).toBe(false);
    expect(latestRef()).toBe('BF-1219-K7QX');
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    expect(
      byId(document, 'cart-lines').querySelectorAll('[data-line]'),
    ).toHaveLength(1);
  });

  it('shows it in an empty cart too, under the trimmed empty message', () => {
    renderCart(document, [], { ...view, lastOrders: [order()] });
    expect(isHidden('cart-orders')).toBe(false);
    expect(text('cart-lines')).toContain('Tu carrito está vacío.');
    expect(
      (byId(document, 'cart-checkout') as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(text('cart-shipping-text')).toBe('Faltan $30 para envío gratis');
  });

  it('trims the empty message padding only while orders show', () => {
    renderCart(document, [], view);
    expect(
      byId(document, 'cart-lines').querySelector('p')?.className,
    ).toContain('py-16');
    renderCart(document, [], { ...view, lastOrders: [order()] });
    const paragraph = byId(document, 'cart-lines').querySelector('p');
    expect(paragraph?.className).toBe(
      'py-3 text-center text-[15px] text-ink-muted',
    );
    expect(paragraph?.className).not.toContain('py-16');
  });

  it('shows nothing when there are no orders, and clears an earlier list', () => {
    renderCart(document, [], { ...view, lastOrders: three });
    renderCart(document, [], view);
    expect(isHidden('cart-orders')).toBe(true);
    expect(text('cart-order-note-0')).toBe('');
    expect(latestRef()).toBeUndefined();
    expect(text('cart-orders-more')).toBe('');
    expect(isHidden('cart-orders-toggle')).toBe(true);
  });

  it('shows no toggle with a single order', () => {
    renderCart(document, [], { ...view, lastOrders: [order()] });
    expect(isHidden('cart-orders-toggle')).toBe(true);
    expect(isHidden('cart-orders-more')).toBe(true);
  });

  it('shows no toggle, and no open list, with a single order even when asked to expand', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order()],
      ordersExpanded: true,
    });
    expect(isHidden('cart-orders-toggle')).toBe(true);
    expect(isHidden('cart-orders-more')).toBe(true);
    expect(
      byId(document, 'cart-orders-toggle').getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it.each([
    [2, 'Ver 1 más'],
    [3, 'Ver 2 más'],
  ])(
    'with %i orders, collapsed, shows the newest and a "%s" toggle',
    (n, label) => {
      renderCart(document, [], { ...view, lastOrders: three.slice(0, n) });
      expect(latestRef()).toBe('BF-1219-K7QX');
      const toggle = byId(document, 'cart-orders-toggle');
      expect(toggle.hidden).toBe(false);
      expect(toggle.textContent).toBe(label);
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.getAttribute('aria-controls')).toBe('cart-orders-more');
      expect(isHidden('cart-orders-more')).toBe(true);
    },
  );

  it('expanded, lists the older orders as rows with their own time and reopen button, and reads "Ver menos"', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: three,
      ordersExpanded: true,
    });
    expect(isHidden('cart-orders-more')).toBe(false);
    expect(latestRef()).toBe('BF-1219-K7QX');
    expect(refsIn('cart-orders-more')).toEqual([
      'BF-1219-M4TR',
      'BF-1218-Q2HW',
    ]);
    expect(byId(document, 'cart-order-note-1').innerHTML).toBe(
      'Pedido <strong class="font-bold text-ink">BF-1219-M4TR</strong> · 09:40',
    );
    expect(byId(document, 'cart-order-note-2').innerHTML).toBe(
      'Pedido <strong class="font-bold text-ink">BF-1218-Q2HW</strong> · 18:12',
    );
    const opens = [
      ...byId(document, 'cart-orders-more').querySelectorAll('button'),
    ];
    expect(opens.map((b) => b.getAttribute('data-reopen'))).toEqual([
      'BF-1219-M4TR',
      'BF-1218-Q2HW',
    ]);
    expect(opens.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Consultar pedido BF-1219-M4TR por WhatsApp',
      'Consultar pedido BF-1218-Q2HW por WhatsApp',
    ]);
    expect(opens.map((b) => b.textContent)).toEqual([
      'Consultar pedido',
      'Consultar pedido',
    ]);
    expect(opens.map((b) => b.hasAttribute('aria-describedby'))).toEqual([
      false,
      false,
    ]);
    const toggle = byId(document, 'cart-orders-toggle');
    expect(toggle.textContent).toBe('Ver menos');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.hidden).toBe(false);
  });

  it('keeps the older orders out of the first row', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: three,
      ordersExpanded: true,
    });
    expect(text('cart-order-note-0')).not.toContain('BF-1219-M4TR');
  });

  it('collapses again when the view is shown without the expanded flag', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: three,
      ordersExpanded: true,
    });
    renderCart(document, [], {
      ...view,
      lastOrders: three,
      ordersExpanded: false,
    });
    expect(isHidden('cart-orders-more')).toBe(true);
    expect(text('cart-orders-toggle')).toBe('Ver 2 más');
    expect(
      byId(document, 'cart-orders-toggle').getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('is collapsed when the flag is not given', () => {
    renderCart(document, [], { ...view, lastOrders: three });
    expect(isHidden('cart-orders-more')).toBe(true);
  });

  it('writes the reference as text, never as markup', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [
        order('<img src=x onerror="alert(1)">'),
        order('"><b>x</b>'),
      ],
      ordersExpanded: true,
    });
    const box = byId(document, 'cart-orders');
    expect(box.querySelector('img')).toBeNull();
    expect(box.querySelector('b')).toBeNull();
    expect(text('cart-order-note-0')).toBe(
      'Último pedido <img src=x onerror="alert(1)"> · 10:42',
    );
    expect(text('cart-order-note-1')).toBe('Pedido "><b>x</b> · 10:42');
    expect(box.querySelector('button')?.getAttribute('data-reopen')).toBe(
      '<img src=x onerror="alert(1)">',
    );
  });

  it('writes the copy as text too, with only the reference in bold', () => {
    renderCart(document, [], {
      ...view,
      copy: { ...copy, lastOrderNote: '<b>Último</b> {ref} & {ref} {time}' },
      lastOrders: [order('BF-0101-AAAA')],
    });
    const note = byId(document, 'cart-order-note-0');
    expect(note.querySelector('b')).toBeNull();
    expect(note.textContent).toBe(
      '<b>Último</b> BF-0101-AAAA & BF-0101-AAAA 10:42',
    );
  });

  it('writes the count into the toggle copy, and the copy as text', () => {
    renderCart(document, [], {
      ...view,
      copy: { ...copy, moreOrdersLabel: '<i>{count}</i> más' },
      lastOrders: three,
    });
    const toggle = byId(document, 'cart-orders-toggle');
    expect(toggle.querySelector('i')).toBeNull();
    expect(toggle.textContent).toBe('<i>2</i> más');
  });

  it('shows the order list again after the sent panel is left', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order()],
      sentRef: 'BF-1219-K7QX',
    });
    expect(isHidden('cart-orders')).toBe(true);
    renderCart(document, [], { ...view, lastOrders: [order()] });
    expect(isHidden('cart-orders')).toBe(false);
  });

  it("shows the time in the machine's local zone", () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order('R1', new Date(2026, 11, 19, 0, 7).getTime())],
    });
    expect(text('cart-order-note-0')).toBe('Último pedido R1 · 00:07');
  });
});

describe('lineHtml', () => {
  it('shows the variant text only for a named variant', () => {
    expect(lineHtml(line('a', 19), copy)).toContain('Chocolate');
    expect(
      lineHtml({ ...line('a', 19), variantTitle: 'Default' }, copy),
    ).not.toContain('Default');
  });

  it('renders a line with its image, variant, stepper and remove button exactly', () => {
    const html = lineHtml(
      { ...line('a', 19, 2), image: { src: '/img/whey.webp', alt: 'Whey' } },
      copy,
    );
    expect(html.trimStart()).toBe(
      [
        '<div class="relative flex gap-3 border-b border-line py-2" data-line="a">',
        '      <img src="/img/whey.webp" alt="" class="size-15 shrink-0 rounded-lg bg-tile object-cover" />',
        '      <div class="min-w-0 flex-1 pr-8">',
        '        <p class="text-[15px] font-semibold"><span data-line-name>Whey</span> <span data-unit-price class="whitespace-nowrap text-[12px] font-normal text-ink-muted">$19.00 c/u</span></p>',
        '        <p class="text-[13px] text-ink-muted">Chocolate</p>',
        '        <div class="mt-1 flex w-fit items-center rounded-full border border-line">',
        '          <button type="button" class="px-3 py-0.5 leading-5 text-ink-muted hover:text-ink" data-qty="-1" aria-label="Reducir cantidad">−</button>',
        '          <span class="min-w-6 text-center text-[14px]">2</span>',
        '          <button type="button" class="px-3 py-0.5 leading-5 text-ink-muted hover:text-ink" data-qty="1" aria-label="Aumentar cantidad">+</button>',
        '        </div>',
        '      </div>',
        '      <p class="self-end text-[15px] font-bold">$38.00</p>',
        '      <button type="button" class="absolute right-0 top-1.5 rounded-md p-1.5 text-ink-muted hover:bg-tile hover:text-ink" data-remove aria-label="Quitar Whey del carrito">',
        '        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
        '      </button>',
        '    </div>',
      ].join('\n'),
    );
  });

  it('renders a line without an image or a variant name with a placeholder thumbnail', () => {
    const html = lineHtml({ ...line('a', 19), variantTitle: 'Default' }, copy);
    expect(html.trimStart()).toBe(
      [
        '<div class="relative flex gap-3 border-b border-line py-2" data-line="a">',
        '      <span class="size-15 shrink-0 rounded-lg bg-tile" aria-hidden="true"></span>',
        '      <div class="min-w-0 flex-1 pr-8">',
        '        <p class="text-[15px] font-semibold"><span data-line-name>Whey</span></p>',
        '        ',
        '        <div class="mt-1 flex w-fit items-center rounded-full border border-line">',
        '          <button type="button" class="px-3 py-0.5 leading-5 text-ink-muted hover:text-ink" data-qty="-1" aria-label="Reducir cantidad">−</button>',
        '          <span class="min-w-6 text-center text-[14px]">1</span>',
        '          <button type="button" class="px-3 py-0.5 leading-5 text-ink-muted hover:text-ink" data-qty="1" aria-label="Aumentar cantidad">+</button>',
        '        </div>',
        '      </div>',
        '      <p class="self-end text-[15px] font-bold">$19.00</p>',
        '      <button type="button" class="absolute right-0 top-1.5 rounded-md p-1.5 text-ink-muted hover:bg-tile hover:text-ink" data-remove aria-label="Quitar Whey del carrito">',
        '        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
        '      </button>',
        '    </div>',
      ].join('\n'),
    );
  });

  it('escapes the image address and the line id', () => {
    const html = lineHtml(
      { ...line('x"y', 19), image: { src: '/a"b.webp', alt: 'Whey' } },
      copy,
    );
    expect(html).toContain('data-line="x&quot;y"');
    expect(html).toContain('<img src="/a&quot;b.webp" alt=""');
  });
});

describe('lineChange', () => {
  const lines = [line('a', 19, 2)];
  const row = () => {
    document.body.innerHTML = `<div id="cart-lines">${lineHtml(lines[0] as CartLine, copy)}</div>`;
    return byId(document, 'cart-lines');
  };

  it('moves the quantity by the stepper', () => {
    const box = row();
    const plus = box.querySelector<HTMLElement>(
      '[data-qty="1"]',
    ) as HTMLElement;
    const minus = box.querySelector<HTMLElement>(
      '[data-qty="-1"]',
    ) as HTMLElement;
    expect(lineChange(plus, lines)).toEqual({ variantId: 'a', quantity: 3 });
    expect(lineChange(minus, lines)).toEqual({ variantId: 'a', quantity: 1 });
  });

  it('asks for a zero quantity from the remove button', () => {
    const box = row();
    const remove = box.querySelector<HTMLElement>(
      '[data-remove]',
    ) as HTMLElement;
    expect(lineChange(remove, lines)).toEqual({ variantId: 'a', quantity: 0 });
  });

  it('ignores a click outside a line', () => {
    document.body.innerHTML = '<p id="other">Texto</p>';
    expect(lineChange(byId(document, 'other'), lines)).toBeUndefined();
  });

  it('ignores a click on the line text, which is neither the stepper nor the remove button', () => {
    const box = row();
    expect(
      lineChange(box.querySelector<HTMLElement>('p') as HTMLElement, lines),
    ).toBeUndefined();
  });

  it('ignores a stepper click on a line that is not in the cart', () => {
    const box = row();
    const plus = box.querySelector<HTMLElement>(
      '[data-qty="1"]',
    ) as HTMLElement;
    expect(lineChange(plus, [line('other', 19)])).toBeUndefined();
  });
});

describe('lineFromControl', () => {
  /** Puts markup on the page and returns its first control with a cart line. */
  const controlIn = (html: string): HTMLElement => {
    document.body.innerHTML = html;
    return byId(document, 'add');
  };
  const oreo = {
    ...line('v3', 28, 3),
    sku: 'BFP-PRO-001-ORE',
    variantTitle: 'Oreo',
  };

  it('adds the line the product page add button carries, variant and quantity included', () => {
    const control = controlIn(
      `<div id="add" data-add-to-cart data-quick-add data-cart-line='${JSON.stringify(oreo)}'><button>Agregar</button></div>`,
    );
    expect(lineFromControl(control)).toEqual(oreo);
  });

  it('adds the line a related card carries, as given', () => {
    const control = controlIn(
      `<button id="add" data-cart-line='${JSON.stringify(line('v1', 9))}' data-quick-add>Agregar</button>`,
    );
    expect(lineFromControl(control)).toEqual(line('v1', 9));
  });

  it('refuses a control without a cart line', () => {
    const bare = controlIn('<button id="add">Agregar</button>');
    expect(() => lineFromControl(bare)).toThrow(
      'The add button has no cart line',
    );
  });

  it.each(['null', '5', '"v1"', '[]', '{"variantId":5}'])(
    'refuses the cart line %s, which is not an object with a text variant id',
    (raw) => {
      const control = controlIn(
        `<button id="add" data-cart-line='${raw}'>Agregar</button>`,
      );
      expect(() => lineFromControl(control)).toThrow(
        new Error('The add button has no cart line'),
      );
    },
  );
});

/** Replaces a window property for one test and returns the function that puts the original back. */
function replaceWindowProperty(name: 'matchMedia', value: unknown): () => void {
  const own = Object.getOwnPropertyDescriptor(window, name);
  Object.defineProperty(window, name, {
    value,
    configurable: true,
    writable: true,
  });
  return () => {
    if (own) Object.defineProperty(window, name, own);
    else Reflect.deleteProperty(window, name);
  };
}

describe('popBadge', () => {
  const keyframes = [{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }];
  const timing = { duration: 260, easing: 'ease-out' };
  let restore: () => void = () => {};

  afterEach(() => {
    restore();
    restore = () => {};
    vi.restoreAllMocks();
  });

  it('does nothing when the element has no Web Animations', () => {
    const badge = document.createElement('span');
    expect(() => popBadge(badge)).not.toThrow();
  });

  it('pops the element with the keyframes and timing when motion is allowed', () => {
    restore = replaceWindowProperty(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
    const badge = document.createElement('span');
    const animate = vi.fn();
    Object.assign(badge, { animate });
    popBadge(badge);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledWith(keyframes, timing);
  });

  it('asks the browser about the reduced-motion preference and does not pop when it is set', () => {
    const query = vi.fn(() => ({ matches: true }));
    restore = replaceWindowProperty('matchMedia', query);
    const badge = document.createElement('span');
    const animate = vi.fn();
    Object.assign(badge, { animate });
    popBadge(badge);
    expect(query).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(animate).not.toHaveBeenCalled();
  });

  it('pops the element when the browser has no media query support', () => {
    restore = replaceWindowProperty('matchMedia', undefined);
    const badge = document.createElement('span');
    const animate = vi.fn();
    Object.assign(badge, { animate });
    popBadge(badge);
    expect(animate).toHaveBeenCalledWith(keyframes, timing);
  });
});

describe('shipping bar text', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it('names the money still missing, with cents when it is not whole dollars', () => {
    addLine(line('a', 25.5));
    show();
    expect(text('cart-shipping-text')).toBe('Faltan $4.50 para envío gratis');
  });

  it('shows the done text at the threshold, not the missing amount', () => {
    addLine(line('a', 30));
    show();
    expect(text('cart-shipping-text')).toBe('¡Genial! Tu envío es gratis');
  });
});

describe('cart drawer switches', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
    addLine(line('a', 19));
  });

  it.each([
    [true, false],
    [false, true],
  ])(
    'showSubtotal %s: the subtotal row hidden is %s',
    (showSubtotal, hidden) => {
      renderCart(document, cartLines.get(), { ...view, showSubtotal });
      expect(byId(document, 'cart-subtotal-row').hidden).toBe(hidden);
      expect(text('cart-subtotal')).toBe('$19.00');
    },
  );

  it.each([
    [true, false],
    [false, true],
  ])('showPaymentNote %s: the note hidden is %s', (showPaymentNote, hidden) => {
    renderCart(document, cartLines.get(), { ...view, showPaymentNote });
    expect(byId(document, 'cart-payment-note').hidden).toBe(hidden);
  });

  it('changes each switch without touching the other', () => {
    renderCart(document, cartLines.get(), {
      ...view,
      showSubtotal: true,
      showPaymentNote: false,
    });
    expect(byId(document, 'cart-subtotal-row').hidden).toBe(false);
    expect(byId(document, 'cart-payment-note').hidden).toBe(true);
  });
});

describe('unit price on a line', () => {
  it('is left out for one unit', () => {
    expect(lineHtml(line('a', 19, 1), copy)).not.toContain('data-unit-price');
  });

  it.each([
    [2, 19, '$19.00 c/u'],
    [3, 19.5, '$19.50 c/u'],
    [12, 0.5, '$0.50 c/u'],
  ])(
    'shows the price of one unit for %s units at %s',
    (quantity, price, label) => {
      const html = lineHtml(line('a', price, quantity), copy);
      expect(html).toContain(`>${label}</span>`);
      expect(html).toContain(' <span data-unit-price ');
    },
  );

  it('uses the copy with the price filled in, escaped', () => {
    const html = lineHtml(line('a', 5, 2), {
      ...copy,
      unitPriceLabel: '<b>{price}</b> each',
    });
    expect(html).toContain('>&lt;b&gt;$5.00&lt;/b&gt; each</span>');
  });

  it('keeps the name in its own element, before the price', () => {
    const html = lineHtml(line('a', 5, 2), copy);
    expect(html.indexOf('<span data-line-name>Whey</span>')).toBeLessThan(
      html.indexOf('data-unit-price'),
    );
  });
});

describe('unitPriceFitsNameLine', () => {
  it.each([
    [10, 20, true],
    [19.9, 20, true],
    [20, 20, false],
    [30, 20, false],
  ])(
    'a price starting at %s with the name ending at %s: %s',
    (top, bottom, fits) => {
      expect(unitPriceFitsNameLine(top, bottom)).toBe(fits);
    },
  );
});

describe('hideUnitPricesThatDoNotFit', () => {
  /** Lays out one row: the name's boxes (top, bottom) and the top of the price. happy-dom measures nothing. */
  function layout(
    nameBoxes: readonly [number, number][],
    hintTop: number,
  ): void {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
      function (this: HTMLElement) {
        return (this.hasAttribute('data-line-name')
          ? nameBoxes.map(([top, bottom]) => ({ top, bottom }))
          : []) as unknown as DOMRectList;
      },
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return {
          top: this.hasAttribute('data-unit-price') ? hintTop : 0,
        } as DOMRect;
      },
    );
  }

  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
    addLine(line('a', 5, 2));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const hint = () =>
    byId(document, 'cart-lines').querySelector<HTMLElement>(
      '[data-unit-price]',
    ) as HTMLElement;

  it('keeps the price that starts on the last line of the name', () => {
    layout([[0, 18]], 2);
    show();
    expect(hint().hidden).toBe(false);
  });

  it('hides the price that wrapped to a line below the name', () => {
    layout([[0, 18]], 23);
    show();
    expect(hint().hidden).toBe(true);
  });

  it('compares with the last line of a name that wraps, not the first', () => {
    layout(
      [
        [0, 18],
        [22, 40],
      ],
      26,
    );
    show();
    expect(hint().hidden).toBe(false);
    layout(
      [
        [0, 18],
        [22, 40],
      ],
      45,
    );
    hideUnitPricesThatDoNotFit(byId(document, 'cart-lines'));
    expect(hint().hidden).toBe(true);
  });

  it('measures again from a clean state: a hidden price comes back when it fits', () => {
    layout([[0, 18]], 23);
    show();
    expect(hint().hidden).toBe(true);
    layout([[0, 18]], 2);
    hideUnitPricesThatDoNotFit(byId(document, 'cart-lines'));
    expect(hint().hidden).toBe(false);
  });

  it('hides and shows the price of every row', () => {
    addLine(line('b', 7, 3, 'Creatina'));
    layout([[0, 18]], 23);
    show();
    const hints = byId(document, 'cart-lines').querySelectorAll<HTMLElement>(
      '[data-unit-price]',
    );
    expect([...hints].map((el) => el.hidden)).toEqual([true, true]);
    layout([[0, 18]], 2);
    hideUnitPricesThatDoNotFit(byId(document, 'cart-lines'));
    expect([...hints].map((el) => el.hidden)).toEqual([false, false]);
  });

  it('leaves the price shown when nothing is laid out (a hidden or closed list)', () => {
    layout([], 99);
    show();
    expect(hint().hidden).toBe(false);
  });

  it('does not measure a row without a unit price', () => {
    cartLines.set([line('a', 5, 1)]);
    layout([[0, 18]], 99);
    show();
    expect(
      byId(document, 'cart-lines').querySelector('[data-unit-price]'),
    ).toBeNull();
  });
});
