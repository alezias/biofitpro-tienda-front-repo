// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addLine,
  cartLines,
  clearCart,
  emptyCart,
  type LastOrder,
  removeLine,
  setQuantity,
} from '../cart';
import type { CartCopy } from '../checkout/browser-config';
import { cartTotals } from '../checkout/totals';
import type { CartLine } from '../commerce/types';
import {
  bindClear,
  byId,
  focusSentTitle,
  lineChange,
  lineFromControl,
  lineHtml,
  noticeLines,
  noticeSentences,
  orderTime,
  popBadge,
  renderCart,
  SHOW_PRODUCT_EVENT,
  showProductInPage,
} from './cart-view';

/** The values of the cart settings file. */
const copy: CartCopy = {
  title: 'Tu carrito',
  ariaDrawer: 'Carrito de compras',
  clearLabel: 'Vaciar',
  ariaClear: 'Vaciar carrito',
  ariaClose: 'Cerrar carrito',
  ariaRemove: 'Quitar {title} del carrito',
  ariaDecrease: 'Reducir cantidad de {title}',
  ariaIncrease: 'Aumentar cantidad de {title}',
  undoRemoved: 'Se quitó {title}',
  undoCleared: 'Se vació el carrito',
  undoLabel: 'Deshacer',
  priceChanged: 'Cambió el precio: {title} ahora cuesta {price}',
  itemRemoved: 'Se quitó {title}: ya no está disponible',
  emptyLine1: 'Tu carrito está vacío',
  emptyLine2: 'Envío gratis desde {threshold}',
  emptyButtonLabel: 'Ver productos',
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
  sentTitle: 'Pedido enviado a WhatsApp',
  sentSummaryMore: 'y {count} más',
  sentBody: 'Por WhatsApp te confirmamos stock, envío y pago.',
  sentReopenLabel: 'Abrir WhatsApp de nuevo',
  sentRestoreLabel: '¿No lo enviaste? Recuperar mi carrito',
  ordersHeading: 'Pedidos anteriores ({count})',
  orderStatusLabel: 'Consultar pedido',
  ariaOrderStatus: 'Consultar pedido {ref} por WhatsApp',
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
  <div id="cart-empty" hidden></div>
  <div id="cart-sent" hidden>
    <h3 id="cart-sent-title" tabindex="-1"></h3>
    <p id="cart-sent-ref"></p>
    <ul id="cart-sent-lines"></ul>
    <p id="cart-sent-more" hidden></p>
    <span id="cart-sent-total"></span>
    <button id="cart-restore" type="button"></button>
  </div>
  <p id="cart-live" role="status"></p>
  <div id="cart-notice" hidden></div>
  <div id="cart-undo" hidden><p id="cart-undo-text"></p><button id="cart-undo-button" type="button"></button></div>
  <div id="cart-totals">
    <div id="cart-subtotal-row"><span id="cart-subtotal"></span></div>
    <span id="cart-shipping-value"></span>
    <span id="cart-total"></span>
    <p id="cart-payment-note"></p>
  </div>
  <div id="cart-footer">
    <button id="cart-checkout" type="button"></button>
    <button id="cart-reopen" type="button" hidden></button>
    <button id="cart-continue" type="button"></button>
    <div id="cart-orders" hidden>
      <button id="cart-orders-toggle" type="button" aria-expanded="false" aria-controls="cart-orders-list"><span id="cart-orders-label"></span></button>
      <ul id="cart-orders-list" hidden></ul>
    </div>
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

  it('shows an empty cart as the empty state: no bar, lines, totals or checkout button', () => {
    show();
    expect(byId(document, 'cart-count').classList.contains('hidden')).toBe(
      true,
    );
    expect(isHidden('cart-empty')).toBe(false);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(true);
    expect(isHidden('cart-continue')).toBe(true);
    expect(byId(document, 'cart-lines').innerHTML).toBe('');
  });

  it('never shows the free-shipping bar when the store has no free shipping', () => {
    addLine(line('a', 500));
    renderCart(document, cartLines.get(), { ...view, threshold: undefined });
    expect(isHidden('cart-shipping')).toBe(true);
    expect(text('cart-shipping-text')).toBe('');
    expect(text('cart-shipping-value')).toBe(copy.shippingPendingValue);
    expect(text('cart-total')).toBe('$500.00');
  });

  it('shows the bar as done for a threshold of 0', () => {
    addLine(line('a', 1));
    renderCart(document, cartLines.get(), { ...view, threshold: 0 });
    expect(isHidden('cart-shipping')).toBe(false);
    expect(text('cart-shipping-text')).toBe(copy.freeShippingDone);
  });

  it('switches to the empty state when the last line goes, and back when a line is added', () => {
    addLine(line('a', 19));
    show();
    expect(isHidden('cart-empty')).toBe(true);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
    expect(isHidden('cart-continue')).toBe(false);
    setQuantity('a', 0);
    show();
    expect(isHidden('cart-empty')).toBe(false);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(true);
    expect(byId(document, 'cart-clear').classList.contains('hidden')).toBe(
      true,
    );
    addLine(line('b', 5));
    show();
    expect(isHidden('cart-empty')).toBe(true);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
    expect(isHidden('cart-continue')).toBe(false);
    expect(
      byId(document, 'cart-lines').querySelectorAll('[data-line]'),
    ).toHaveLength(1);
  });

  it('hides the footer of an empty cart with no history, and keeps it with history', () => {
    show();
    expect(isHidden('cart-footer')).toBe(true);
    renderCart(document, [], { ...view, lastOrders: [order()] });
    expect(isHidden('cart-footer')).toBe(false);
    expect(isHidden('cart-orders')).toBe(false);
    expect(isHidden('cart-continue')).toBe(true);
    addLine(line('a', 19));
    show();
    expect(isHidden('cart-footer')).toBe(false);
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

  it('keeps a zero subtotal and bar behind the empty state', () => {
    show();
    expect(text('cart-shipping-text')).toBe('Faltan $30 para envío gratis');
    expect(text('cart-shipping-value')).toBe('Se confirma por WhatsApp');
    expect(
      (byId(document, 'cart-checkout') as HTMLButtonElement).disabled,
    ).toBe(true);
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
const SENT_PARTS = ['cart-sent', 'cart-reopen'];
const CART_PARTS = [
  'cart-shipping',
  'cart-lines',
  'cart-totals',
  'cart-checkout',
];
/** Orders newest first, as the store keeps them: the first four are today, the fifth is yesterday. */
const stored = [
  order('BF-1219-P8LN', at(12, 30)),
  order('BF-1219-K7QX', at(11, 5)),
  order('BF-1219-M4TR', at(9, 40)),
  order('BF-1218-Q2HW', at(18, 12)),
  order('BF-1218-Z9ZZ', at(8, 1)),
];
const rowsOf = (): HTMLElement[] => [
  ...byId(document, 'cart-orders-list').querySelectorAll<HTMLElement>(
    '[data-order]',
  ),
];
const refsShown = () => rowsOf().map((row) => row.dataset.order);
const toggle = () => byId(document, 'cart-orders-toggle');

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

describe('order table count rule', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it.each([
    [0, []],
    [1, ['BF-1219-P8LN']],
    [2, ['BF-1219-P8LN', 'BF-1219-K7QX']],
    [3, ['BF-1219-P8LN', 'BF-1219-K7QX', 'BF-1219-M4TR']],
    [4, ['BF-1219-P8LN', 'BF-1219-K7QX', 'BF-1219-M4TR']],
    [5, ['BF-1219-P8LN', 'BF-1219-K7QX', 'BF-1219-M4TR']],
  ])(
    'normal view with %i orders, collapsed: the newest three behind the closed row',
    (n, refs) => {
      renderCart(document, [], { ...view, lastOrders: stored.slice(0, n) });
      expect(refsShown()).toEqual(refs);
      expect(isHidden('cart-orders')).toBe(n === 0);
      expect(isHidden('cart-orders-list')).toBe(true);
    },
  );

  it.each([
    [0, []],
    [1, ['BF-1219-P8LN']],
    [2, ['BF-1219-P8LN', 'BF-1219-K7QX']],
    [3, ['BF-1219-P8LN', 'BF-1219-K7QX', 'BF-1219-M4TR']],
    [4, ['BF-1219-P8LN', 'BF-1219-K7QX', 'BF-1219-M4TR']],
    [5, ['BF-1219-P8LN', 'BF-1219-K7QX', 'BF-1219-M4TR']],
  ])(
    'normal view with %i orders, expanded: the newest three, newest first',
    (n, refs) => {
      renderCart(document, [], {
        ...view,
        lastOrders: stored.slice(0, n),
        ordersExpanded: true,
      });
      expect(refsShown()).toEqual(refs.slice(0, Math.max(n, 0)));
    },
  );

  it.each([
    [1, [], true],
    [2, ['BF-1219-K7QX'], false],
    [3, ['BF-1219-K7QX', 'BF-1219-M4TR'], false],
    [4, ['BF-1219-K7QX', 'BF-1219-M4TR', 'BF-1218-Q2HW'], false],
    [5, ['BF-1219-K7QX', 'BF-1219-M4TR', 'BF-1218-Q2HW'], false],
  ])(
    'sent view with %i stored orders, expanded: the sent one never listed, at most three rows',
    (n, refs, hidden) => {
      renderCart(document, [], {
        ...view,
        lastOrders: stored.slice(0, n),
        sentRef: 'BF-1219-P8LN',
        ordersExpanded: true,
      });
      expect(refsShown()).toEqual(refs);
      expect(isHidden('cart-orders')).toBe(hidden);
      expect(text('cart-orders')).not.toContain('BF-1219-P8LN');
      expect(text('cart-sent-ref')).toBe('BF-1219-P8LN');
    },
  );

  it('sent view with no stored order: nothing listed', () => {
    renderCart(document, [], { ...view, lastOrders: [], sentRef: 'X' });
    expect(refsShown()).toEqual([]);
    expect(isHidden('cart-orders')).toBe(true);
  });

  it('never lists the sent order, whichever place it holds in the list', () => {
    for (const sent of stored.slice(0, 4)) {
      renderCart(document, [], {
        ...view,
        lastOrders: stored.slice(0, 4),
        sentRef: sent.ref,
        ordersExpanded: true,
      });
      expect(refsShown()).toHaveLength(3);
      expect(refsShown()).not.toContain(sent.ref);
      expect(text('cart-sent-ref')).toBe(sent.ref);
    }
  });

  it('keeps the stored order of the other rows when the sent one is in the middle', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 4),
      sentRef: 'BF-1219-K7QX',
      ordersExpanded: true,
    });
    expect(refsShown()).toEqual([
      'BF-1219-P8LN',
      'BF-1219-M4TR',
      'BF-1218-Q2HW',
    ]);
  });

  it('lists the sent order too once the cart has lines again (normal view)', () => {
    addLine(line('a', 19));
    renderCart(document, cartLines.get(), {
      ...view,
      lastOrders: stored.slice(0, 2),
      sentRef: 'BF-1219-P8LN',
      ordersExpanded: true,
    });
    expect(refsShown()).toEqual(['BF-1219-P8LN', 'BF-1219-K7QX']);
  });

  it('lists the order of an unknown sent reference in the normal view, nothing excluded', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 2),
      sentRef: 'BF-0000-NONE',
      ordersExpanded: true,
    });
    expect(refsShown()).toEqual(['BF-1219-P8LN', 'BF-1219-K7QX']);
  });
});

describe('order history row', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it('is hidden with no orders, even when asked to expand', () => {
    renderCart(document, [], { ...view, lastOrders: [], ordersExpanded: true });
    expect(isHidden('cart-orders')).toBe(true);
    expect(isHidden('cart-orders-list')).toBe(true);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it.each([
    [1, 'Pedidos anteriores (1)'],
    [3, 'Pedidos anteriores (3)'],
    [5, 'Pedidos anteriores (3)'],
  ])(
    'with %i stored orders, collapsed: the row reads "%s" and the table is closed',
    (n, label) => {
      renderCart(document, [], { ...view, lastOrders: stored.slice(0, n) });
      expect(isHidden('cart-orders')).toBe(false);
      expect(text('cart-orders-label')).toBe(label);
      expect(toggle().tagName).toBe('BUTTON');
      expect(toggle().getAttribute('aria-expanded')).toBe('false');
      expect(toggle().getAttribute('aria-controls')).toBe('cart-orders-list');
      expect(isHidden('cart-orders-list')).toBe(true);
    },
  );

  it('expanded: the row stays and the table opens', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 3),
      ordersExpanded: true,
    });
    expect(text('cart-orders-label')).toBe('Pedidos anteriores (3)');
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(isHidden('cart-orders-list')).toBe(false);
    expect(rowsOf()).toHaveLength(3);
  });

  it('opens with one order too, since the row is the only way to its table', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 1),
      ordersExpanded: true,
    });
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(isHidden('cart-orders-list')).toBe(false);
  });

  it('counts the rows of the sent view, not the sent order', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 3),
      sentRef: 'BF-1219-P8LN',
    });
    expect(text('cart-orders-label')).toBe('Pedidos anteriores (2)');
  });

  it('collapses again when the view is shown without the expanded flag', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 3),
      ordersExpanded: true,
    });
    renderCart(document, [], { ...view, lastOrders: stored.slice(0, 3) });
    expect(isHidden('cart-orders-list')).toBe(true);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it('writes the count into the row copy, and the copy as text', () => {
    renderCart(document, [], {
      ...view,
      copy: { ...copy, ordersHeading: '<i>{count}</i> antes' },
      lastOrders: stored.slice(0, 3),
    });
    expect(toggle().querySelector('i')).toBeNull();
    expect(text('cart-orders-label')).toBe('<i>3</i> antes');
  });

  it('clears the table when the orders go', () => {
    renderCart(document, [], { ...view, lastOrders: stored.slice(0, 3) });
    renderCart(document, [], view);
    expect(isHidden('cart-orders')).toBe(true);
    expect(rowsOf()).toHaveLength(0);
    expect(text('cart-orders-list')).toBe('');
  });
});

describe('order table rows', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it('writes a row as the reference in monospace, the time, and the status button, with no "Pedido" words', () => {
    renderCart(document, [], { ...view, lastOrders: [order()] });
    const row = rowsOf()[0] as HTMLElement;
    expect(row.tagName).toBe('LI');
    expect(row.className).not.toContain('border');
    const [ref, time] = [...(row.firstElementChild?.children ?? [])];
    expect(ref?.textContent).toBe('BF-1219-K7QX');
    expect(ref?.className).toContain('font-mono');
    expect(time?.textContent).toBe('10:42');
    expect(row.querySelector('button')?.textContent).toBe('Consultar pedido');
    expect(row.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'BF-1219-K7QX 10:42 Consultar pedido',
    );
    expect(text('cart-orders-list')).not.toContain('Último');
  });

  it('gives each button its reference and its own accessible name, escaped', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order('R"1'), order('R"2" x=y')],
      ordersExpanded: true,
    });
    const buttons = [
      ...byId(document, 'cart-orders-list').querySelectorAll('button'),
    ];
    expect(buttons.map((b) => b.getAttribute('data-reopen'))).toEqual([
      'R"1',
      'R"2" x=y',
    ]);
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Consultar pedido R"1 por WhatsApp',
      'Consultar pedido R"2" x=y por WhatsApp',
    ]);
    expect(buttons[1]?.outerHTML).toContain(
      'aria-label="Consultar pedido R&quot;2&quot; x=y por WhatsApp"',
    );
    expect(buttons.map((b) => b.hasAttribute('aria-describedby'))).toEqual([
      false,
      false,
    ]);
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
    expect(refsShown()).toEqual([
      '<img src=x onerror="alert(1)">',
      '"><b>x</b>',
    ]);
    expect(rowsOf()[0]?.textContent).toContain(
      '<img src=x onerror="alert(1)">',
    );
  });

  it('writes the status label and the time as text', () => {
    renderCart(document, [], {
      ...view,
      copy: { ...copy, orderStatusLabel: '<u>Ver</u>' },
      lastOrders: [order()],
    });
    expect(byId(document, 'cart-orders-list').querySelector('u')).toBeNull();
    expect(rowsOf()[0]?.textContent).toContain('<u>Ver</u>');
  });

  it("shows the time in the machine's local zone, two digits", () => {
    renderCart(document, [], {
      ...view,
      lastOrders: [order('R1', new Date(2026, 11, 19, 0, 7).getTime())],
    });
    expect(rowsOf()[0]?.textContent).toContain('00:07');
  });

  it('lists each expanded row with its own time', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(1, 4),
      ordersExpanded: true,
    });
    expect(
      rowsOf().map((r) => r.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      'BF-1219-K7QX 11:05 Consultar pedido',
      'BF-1219-M4TR 09:40 Consultar pedido',
      'BF-1218-Q2HW 18:12 Consultar pedido',
    ]);
  });
});

describe('cart drawer view with recent orders', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it('shows it with lines in the cart, next to the lines and totals', () => {
    addLine(line('a', 19));
    renderCart(document, cartLines.get(), { ...view, lastOrders: [order()] });
    expect(isHidden('cart-orders')).toBe(false);
    expect(refsShown()).toEqual(['BF-1219-K7QX']);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(false);
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    expect(
      byId(document, 'cart-lines').querySelectorAll('[data-line]'),
    ).toHaveLength(1);
  });

  it('shows it in the empty state too, which stays visible with the history', () => {
    renderCart(document, [], { ...view, lastOrders: [order()] });
    expect(isHidden('cart-orders')).toBe(false);
    expect(isHidden('cart-empty')).toBe(false);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(true);
    expect(text('cart-orders-label')).toBe('Pedidos anteriores (1)');
  });

  it('shows the order table again after the sent panel is left', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 2),
      sentRef: 'BF-1219-P8LN',
    });
    expect(refsShown()).toEqual(['BF-1219-K7QX']);
    renderCart(document, [], { ...view, lastOrders: stored.slice(0, 2) });
    expect(refsShown()).toEqual(['BF-1219-P8LN', 'BF-1219-K7QX']);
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
    expect(isHidden('cart-empty')).toBe(true);
    expect(isHidden('cart-continue')).toBe(false);
    expect(text('cart-sent-ref')).toBe('BF-1219-K7QX');
  });

  it('keeps the restore link inside the sent panel, so it shows and hides with it', () => {
    expect(
      byId(document, 'cart-sent').contains(byId(document, 'cart-restore')),
    ).toBe(true);
    expect(
      byId(document, 'cart-sent').contains(byId(document, 'cart-reopen')),
    ).toBe(false);
  });

  it('keeps the live region, the reference and the panel as they are with other orders listed', () => {
    renderCart(document, [], {
      ...sent,
      lastOrders: stored.slice(0, 3),
      sentRef: 'BF-1219-P8LN',
    });
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(false);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(true);
    expect(text('cart-live')).toBe('Pedido enviado a WhatsApp BF-1219-P8LN');
    expect(text('cart-sent-ref')).toBe('BF-1219-P8LN');
  });

  it('shows the badge at zero: hidden, with the count 0', () => {
    renderCart(document, [], sent);
    expect(text('cart-count')).toBe('0');
    expect(byId(document, 'cart-count').classList.contains('hidden')).toBe(
      true,
    );
  });

  it('shows the order just sent, by reference, not the newest one', () => {
    renderCart(document, [], {
      ...view,
      lastOrders: stored.slice(0, 3),
      sentRef: 'BF-1219-M4TR',
    });
    expect(text('cart-sent-ref')).toBe('BF-1219-M4TR');
    expect(text('cart-live')).toBe('Pedido enviado a WhatsApp BF-1219-M4TR');
  });

  it('moves focus to the title of the sent panel', () => {
    renderCart(document, [], sent);
    focusSentTitle(document);
    expect(document.activeElement).toBe(byId(document, 'cart-sent-title'));
  });

  it('shows the cart, and the order table, once the cart has lines again', () => {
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
    expect(isHidden('cart-empty')).toBe(false);
    expect(text('cart-live')).toBe('');
    expect(text('cart-sent-ref')).toBe('');
    expect(text('cart-sent-lines')).toBe('');
    expect(isHidden('cart-orders')).toBe(false);
  });

  it('shows no sent panel when there are no orders at all', () => {
    renderCart(document, [], { ...view, sentRef: 'BF-1219-K7QX' });
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    expect(isHidden('cart-empty')).toBe(false);
  });

  it('hides the sent panel again when the view is shown without a sent reference', () => {
    renderCart(document, [], sent);
    renderCart(document, [], { ...view, lastOrders: [order()] });
    for (const id of SENT_PARTS) expect(isHidden(id)).toBe(true);
    for (const id of CART_PARTS) expect(isHidden(id)).toBe(true);
    expect(isHidden('cart-empty')).toBe(false);
    expect(text('cart-live')).toBe('');
    expect(text('cart-sent-ref')).toBe('');
    expect(isHidden('cart-orders')).toBe(false);
  });
});

/** An order of `count` lines, each a different product at $10 times its quantity. */
const orderOfLines = (count: number, ref = 'BF-1219-S1'): LastOrder => ({
  ref,
  createdAt: at(10, 42),
  lines: Array.from({ length: count }, (_, i) =>
    line(`v${i + 1}`, 10, i + 1, `Producto ${i + 1}`),
  ),
});
const summaryItems = (): string[] =>
  [...byId(document, 'cart-sent-lines').querySelectorAll('li')].map(
    (li) => li.textContent ?? '',
  );
const showSent = (o: LastOrder, copyOverride: CartCopy = copy) =>
  renderCart(document, [], {
    ...view,
    copy: copyOverride,
    lastOrders: [o],
    sentRef: o.ref,
  });

describe('sent panel order summary', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it.each([
    [1, 1, false],
    [2, 2, false],
    [3, 3, false],
    [4, 3, true],
    [7, 3, true],
  ])(
    'an order of %i lines lists %i and shows the "more" line: %s',
    (count, listed, more) => {
      showSent(orderOfLines(count));
      expect(summaryItems()).toHaveLength(listed);
      expect(isHidden('cart-sent-more')).toBe(!more);
    },
  );

  it.each([
    [4, 'y 1 más'],
    [5, 'y 2 más'],
    [7, 'y 4 más'],
    [12, 'y 9 más'],
  ])('an order of %i lines says "%s"', (count, label) => {
    showSent(orderOfLines(count));
    expect(text('cart-sent-more')).toBe(label);
  });

  it('lists the first three lines in cart order as "qty × title (variant)"', () => {
    showSent(orderOfLines(4));
    expect(summaryItems()).toEqual([
      '1 × Producto 1 (Chocolate)',
      '2 × Producto 2 (Chocolate)',
      '3 × Producto 3 (Chocolate)',
    ]);
  });

  it('leaves the parentheses out for a line with the default variant or none', () => {
    const o = orderOfLines(3);
    o.lines = o.lines.map((l, i) => ({
      ...l,
      variantTitle: ['Default Title', 'Default', ''][i] ?? '',
    }));
    showSent(o);
    expect(summaryItems()).toEqual([
      '1 × Producto 1',
      '2 × Producto 2',
      '3 × Producto 3',
    ]);
  });

  it('writes the total of the whole order, not only of the listed lines', () => {
    // 1×10 + 2×10 + 3×10 + 4×10 + 5×10 = 150
    showSent(orderOfLines(5));
    expect(text('cart-sent-total')).toBe('$150.00');
    showSent(orderOfLines(1));
    expect(text('cart-sent-total')).toBe('$10.00');
  });

  it('writes the total with cents', () => {
    const o = orderOfLines(1);
    o.lines = [line('a', 19.99, 3)];
    showSent(o);
    expect(text('cart-sent-total')).toBe('$59.97');
  });

  it('writes the title, variant and "more" copy as text, never as markup', () => {
    const o = orderOfLines(4);
    o.lines = o.lines.map((l) => ({
      ...l,
      title: '<img src=x onerror="alert(1)">',
      variantTitle: '"><b>x</b>',
    }));
    showSent(o, { ...copy, sentSummaryMore: '<i>{count}</i> más' });
    const panel = byId(document, 'cart-sent');
    expect(panel.querySelector('img')).toBeNull();
    expect(panel.querySelector('b')).toBeNull();
    expect(panel.querySelector('i')).toBeNull();
    expect(summaryItems()[0]).toBe(
      '1 × <img src=x onerror="alert(1)"> ("><b>x</b>)',
    );
    expect(text('cart-sent-more')).toBe('<i>1</i> más');
  });

  it('clears the summary when the sent panel is left', () => {
    showSent(orderOfLines(5));
    renderCart(document, [], view);
    expect(text('cart-sent-lines')).toBe('');
    expect(text('cart-sent-total')).toBe('$0.00');
  });
});

describe('lineHtml', () => {
  it('shows the variant text only for a named variant', () => {
    expect(lineHtml(line('a', 19), copy)).toContain('Chocolate');
    expect(
      lineHtml({ ...line('a', 19), variantTitle: 'Default' }, copy),
    ).not.toContain('Default');
  });

  it('adds the product size after the variant, "Chocolate · 4 lb"', () => {
    expect(lineHtml({ ...line('a', 19), size: '4 lb' }, copy)).toContain(
      '<p class="text-note text-ink-muted">Chocolate · 4 lb</p>',
    );
  });

  it('shows the size alone for the default variant, and nothing for a blank size', () => {
    const plain = { ...line('a', 19), variantTitle: 'Default Title' };
    expect(lineHtml({ ...plain, size: '4 lb' }, copy)).toContain(
      '<p class="text-note text-ink-muted">4 lb</p>',
    );
    expect(lineHtml({ ...plain, size: ' ' }, copy)).not.toContain('text-note');
    expect(lineHtml({ ...line('a', 19), size: '' }, copy)).toContain(
      '>Chocolate</p>',
    );
  });

  it('ignores a size that is not text, such as one hand-edited into storage', () => {
    const odd = { ...line('a', 19), size: 4 } as unknown as Parameters<
      typeof lineHtml
    >[0];
    expect(lineHtml(odd, copy)).toContain('>Chocolate</p>');
  });

  it('writes the size as text, never as markup', () => {
    const html = lineHtml({ ...line('a', 19), size: '<b>4 lb</b>' }, copy);
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;4 lb&lt;/b&gt;');
  });

  it('renders a line with its image, variant, stepper and remove button exactly', () => {
    const html = lineHtml(
      { ...line('a', 19, 2), image: { src: '/img/whey.webp', alt: 'Whey' } },
      copy,
    );
    expect(html.trimStart()).toBe(
      [
        '<div class="relative flex gap-3 border-b border-line py-2.5" data-line="a">',
        '      <a href="/producto/whey/?sabor=a" class="flex shrink-0 self-start" tabindex="-1" aria-hidden="true"><img src="/img/whey.webp" alt="" class="size-19 shrink-0 rounded-lg bg-plinth object-cover" /></a>',
        '      <div class="min-w-0 flex-1">',
        '        <p class="pr-8 text-body font-semibold"><a href="/producto/whey/?sabor=a" class="underline-offset-4 hover:underline">Whey</a></p>',
        '        <p class="text-note text-ink-muted">Chocolate</p>',
        '        <div class="mt-1 flex items-center gap-2">',
        '          <div class="flex shrink-0 items-center rounded-pill border border-line">',
        '            <button type="button" class="relative h-8 min-w-9 px-3 leading-5 text-ink-muted [--tap:-6px_-4px] hover:text-ink" data-tap data-qty="-1" aria-label="Reducir cantidad de Whey">−</button>',
        '            <span class="min-w-6 text-center text-label">2</span>',
        '            <button type="button" class="relative h-8 min-w-9 px-3 leading-5 text-ink-muted [--tap:-6px_-4px] hover:text-ink" data-tap data-qty="1" aria-label="Aumentar cantidad de Whey">+</button>',
        '          </div>',
        '          <span data-unit-price class="min-w-0 truncate text-caption text-ink-muted">$19.00 c/u</span>',
        '          <p class="ml-auto shrink-0 text-body font-bold">$38.00</p>',
        '        </div>',
        '      </div>',
        '      <button type="button" class="absolute right-0 top-1.5 rounded-md p-1.5 text-ink-muted hover:bg-plinth hover:text-ink" data-tap data-remove aria-label="Quitar Whey del carrito">',
        '        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
        '      </button>',
        '    </div>',
      ].join('\n'),
    );
  });

  it('renders a line without an image or a variant name with a placeholder thumbnail', () => {
    const html = lineHtml({ ...line('a', 19), variantTitle: 'Default' }, copy);
    expect(html.trimStart()).toBe(
      [
        '<div class="relative flex gap-3 border-b border-line py-2.5" data-line="a">',
        '      <a href="/producto/whey/" class="flex shrink-0 self-start" tabindex="-1" aria-hidden="true"><span class="size-19 shrink-0 rounded-lg bg-plinth" aria-hidden="true"></span></a>',
        '      <div class="min-w-0 flex-1">',
        '        <p class="pr-8 text-body font-semibold"><a href="/producto/whey/" class="underline-offset-4 hover:underline">Whey</a></p>',
        '        ',
        '        <div class="mt-1 flex items-center gap-2">',
        '          <div class="flex shrink-0 items-center rounded-pill border border-line">',
        '            <button type="button" class="relative h-8 min-w-9 px-3 leading-5 text-ink-muted [--tap:-6px_-4px] hover:text-ink" data-tap data-qty="-1" aria-label="Reducir cantidad de Whey">−</button>',
        '            <span class="min-w-6 text-center text-label">1</span>',
        '            <button type="button" class="relative h-8 min-w-9 px-3 leading-5 text-ink-muted [--tap:-6px_-4px] hover:text-ink" data-tap data-qty="1" aria-label="Aumentar cantidad de Whey">+</button>',
        '          </div>',
        '          ',
        '          <p class="ml-auto shrink-0 text-body font-bold">$19.00</p>',
        '        </div>',
        '      </div>',
        '      <button type="button" class="absolute right-0 top-1.5 rounded-md p-1.5 text-ink-muted hover:bg-plinth hover:text-ink" data-tap data-remove aria-label="Quitar Whey del carrito">',
        '        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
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

describe('lineHtml without a product page', () => {
  it.each([undefined, '', 7])(
    'draws no link for a saved line whose product handle is %j',
    (productHandle) => {
      const saved = { ...line('a', 19), productHandle } as unknown as CartLine;
      const html = lineHtml(saved, copy);
      expect(html).not.toContain('<a ');
      expect(html).toContain(
        '<p class="pr-8 text-body font-semibold">Whey</p>',
      );
    },
  );
});

describe('showProductInPage', () => {
  /** A click on the title link of a drawn line, as the drawer's listener sees it. */
  function click(init: MouseEventInit = {}): {
    answer: boolean;
    event: MouseEvent;
  } {
    document.body.innerHTML = lineHtml(line('a', 19), copy);
    const link = document.querySelector('p a');
    let answer = false;
    const event = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      ...init,
    });
    link?.addEventListener('click', (e) => {
      answer = showProductInPage(e as MouseEvent, [line('a', 19)]);
    });
    link?.dispatchEvent(event);
    return { answer, event };
  }

  it('follows the link when no page takes the product', () => {
    const { answer, event } = click();
    expect(answer).toBe(false);
    expect(event.defaultPrevented).toBe(false);
  });

  it('stays on the page that takes the product, and tells it the handle and variant', () => {
    const seen: unknown[] = [];
    const take = (e: Event): void => {
      seen.push((e as CustomEvent).detail);
      e.preventDefault();
    };
    document.addEventListener(SHOW_PRODUCT_EVENT, take);
    const { answer, event } = click();
    document.removeEventListener(SHOW_PRODUCT_EVENT, take);
    expect(answer).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(seen).toEqual([{ handle: 'whey', variantId: 'a' }]);
  });

  it.each([
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])('leaves a click with %j to the browser', (init) => {
    const take = vi.fn((e: Event) => e.preventDefault());
    document.addEventListener(SHOW_PRODUCT_EVENT, take);
    const { answer } = click(init);
    document.removeEventListener(SHOW_PRODUCT_EVENT, take);
    expect(answer).toBe(false);
    expect(take).not.toHaveBeenCalled();
  });
});

describe('lineHtml sizes', () => {
  /** The row of a line's markup as a DOM node, so a test reads its class tokens. */
  const rowOf = (html: string): HTMLElement => {
    const box = document.createElement('div');
    box.innerHTML = html;
    return box.firstElementChild as HTMLElement;
  };
  const tokens = (el: Element | null | undefined): string[] =>
    el?.className.split(' ') ?? [];

  it.each([
    ['minus', '-1'],
    ['plus', '1'],
  ])(
    'gives the %s button a 32 px height and a 36 px minimum width',
    (_, step) => {
      const row = rowOf(lineHtml(line('a', 19, 2), copy));
      const button = row.querySelector(`[data-qty="${step}"]`);
      expect(tokens(button)).toContain('h-8');
      expect(tokens(button)).toContain('min-w-9');
    },
  );

  it('keeps the count between the buttons at its minimum width', () => {
    const row = rowOf(lineHtml(line('a', 19, 2), copy));
    const count = row.querySelector('[data-qty="-1"]')?.nextElementSibling;
    expect(count?.textContent).toBe('2');
    expect(tokens(count)).toContain('min-w-6');
  });

  it('gives the photo a 76 px box', () => {
    const photo = rowOf(
      lineHtml(
        { ...line('a', 19), image: { src: '/img/whey.webp', alt: 'Whey' } },
        copy,
      ),
    ).firstElementChild?.firstElementChild;
    expect(photo?.tagName).toBe('IMG');
    expect(tokens(photo)).toContain('size-19');
    expect(tokens(photo)).not.toContain('size-15');
  });

  it('gives the placeholder tile of a line without an image the same 76 px box', () => {
    const tile = rowOf(lineHtml(line('a', 19), copy)).firstElementChild
      ?.firstElementChild;
    expect(tile?.tagName).toBe('SPAN');
    expect(tokens(tile)).toContain('size-19');
    expect(tokens(tile)).not.toContain('size-15');
  });

  it('pads each row 10 px at the top and the bottom', () => {
    const row = rowOf(lineHtml(line('a', 19), copy));
    expect(tokens(row)).toContain('py-2.5');
    expect(tokens(row)).not.toContain('py-2');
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
    },
  );

  it('uses the copy with the price filled in, escaped', () => {
    const html = lineHtml(line('a', 5, 2), {
      ...copy,
      unitPriceLabel: '<b>{price}</b> each',
    });
    expect(html).toContain('>&lt;b&gt;$5.00&lt;/b&gt; each</span>');
  });

  it('orders the row: stepper, unit price, line total', () => {
    const html = lineHtml(line('a', 19, 2), copy);
    const stepper = html.indexOf('data-qty="1"');
    const hint = html.indexOf('data-unit-price');
    const total = html.indexOf('ml-auto');
    expect(stepper).toBeGreaterThan(-1);
    expect(hint).toBeGreaterThan(stepper);
    expect(total).toBeGreaterThan(hint);
  });

  it('truncates the price instead of wrapping it, and keeps the total on the row', () => {
    const html = lineHtml(line('a', 129.99, 3), copy);
    expect(html).toContain(
      '<span data-unit-price class="min-w-0 truncate text-caption text-ink-muted">$129.99 c/u</span>',
    );
    expect(html).toContain(
      '<p class="ml-auto shrink-0 text-body font-bold">$389.97</p>',
    );
  });

  it('keeps the room for the remove button on the name only', () => {
    const html = lineHtml(line('a', 19, 2), copy);
    expect(html).toContain('<p class="pr-8 text-body font-semibold"><a ');
    expect(html.match(/pr-8/g)).toHaveLength(1);
  });
});

describe('the removal line', () => {
  const before = [line('a', 10, 1, 'Whey <1>')];

  it('names the product on each of its buttons', () => {
    document.body.innerHTML = lineHtml(line('a', 10, 1, 'Whey <1>'), copy);
    expect(
      Array.from(document.querySelectorAll('button'), (b) =>
        b.getAttribute('aria-label'),
      ),
    ).toEqual([
      'Reducir cantidad de Whey <1>',
      'Aumentar cantidad de Whey <1>',
      'Quitar Whey <1> del carrito',
    ]);
  });

  it.each([
    ['Whey <1>', 'Se quitó Whey <1>'],
    [undefined, 'Se vació el carrito'],
  ])('says what happened and offers to undo it (%s)', (title, message) => {
    document.body.innerHTML = MARKUP;
    const after: CartLine[] = [];
    renderCart(document, after, {
      ...view,
      removal: { title, before, after },
    });
    expect(byId(document, 'cart-undo').hidden).toBe(false);
    expect(text('cart-undo-text')).toBe(message);
    expect(text('cart-undo-button')).toBe('Deshacer');
    expect(text('cart-live')).toBe(message);
  });

  it('is not written again by another render, which a screen reader would read out twice', () => {
    document.body.innerHTML = MARKUP;
    const after: CartLine[] = [];
    const options = { ...view, removal: { title: 'Whey', before, after } };
    renderCart(document, after, options);
    const said = byId(document, 'cart-live').firstChild;
    renderCart(document, after, options);
    expect(said).not.toBeNull();
    expect(byId(document, 'cart-live').firstChild).toBe(said);
  });

  it('goes away once the lines are not the ones the removal left', () => {
    document.body.innerHTML = MARKUP;
    renderCart(document, [], {
      ...view,
      removal: { title: 'Whey', before, after: [] },
    });
    expect(byId(document, 'cart-undo').hidden).toBe(true);
    expect(text('cart-live')).toBe('');
  });
});

describe('the price check note', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  it('names the product and its flavor, with the new price of one unit', () => {
    expect(
      noticeLines(
        [
          {
            kind: 'price',
            title: 'Whey',
            variantTitle: 'Oreo',
            price: { amount: 25, currency: 'USD' },
          },
          { kind: 'removed', title: 'Creatina', variantTitle: 'Default Title' },
        ],
        copy,
      ),
    ).toEqual([
      'Cambió el precio: Whey (Oreo) ahora cuesta $25.00',
      'Se quitó Creatina: ya no está disponible',
    ]);
  });

  const showNotice = (notice: string[]) =>
    renderCart(document, cartLines.get(), { ...view, notice });

  it('shows the note on an emptied cart and reads it once', () => {
    showNotice(['<b>Uno</b>', 'Dos']);
    expect(isHidden('cart-notice')).toBe(false);
    expect(isHidden('cart-empty')).toBe(false);
    expect(isHidden('cart-sent')).toBe(true);
    expect(byId(document, 'cart-notice').children).toHaveLength(2);
    expect(text('cart-notice')).toBe('<b>Uno</b>Dos');
    expect(text('cart-live')).toBe('<b>Uno</b> Dos');
    showNotice(['<b>Uno</b>', 'Dos']);
    expect(text('cart-live')).toBe('<b>Uno</b> Dos');
    byId(document, 'cart-live').textContent = 'Otro aviso';
    showNotice(['<b>Uno</b>', 'Dos']);
    expect(text('cart-live')).toBe('');
  });

  it('hides the note when there is none', () => {
    showNotice(['Uno']);
    showNotice([]);
    expect(isHidden('cart-notice')).toBe(true);
    expect(text('cart-live')).toBe('');
  });
});

describe('marks for the CMS preview', () => {
  beforeEach(() => {
    clearCart();
    document.body.innerHTML = MARKUP;
  });

  const markOf = (selector: string): string | null | undefined =>
    document.querySelector(selector)?.getAttribute('data-cms');
  const draw = (extra: Partial<Parameters<typeof renderCart>[2]> = {}) =>
    renderCart(document, cartLines.get(), { ...view, marks: true, ...extra });

  it('marks nothing outside the preview', () => {
    addLine(line('a', 19, 2));
    renderCart(document, cartLines.get(), {
      ...view,
      lastOrders: [{ ref: 'BF-1', createdAt: 0, lines: cartLines.get() }],
      ordersExpanded: true,
      notice: ['Aviso'],
      noticeFields: new Map([['Aviso', 'priceChanged']]),
    });
    expect(document.querySelectorAll('[data-cms]')).toHaveLength(0);
  });

  it('marks a line and the totals as calculated, and the unit price label as its text', () => {
    addLine(line('a', 19, 2));
    draw();
    expect(markOf('[data-line]')).toBe('none');
    expect(markOf('[data-unit-price]')).toBe('settings/cart#unitPriceLabel');
    for (const id of ['cart-count', 'cart-subtotal', 'cart-total']) {
      expect(markOf(`#${id}`)).toBe('none');
    }
  });

  it('points the shipping texts to the field that shows at the subtotal', () => {
    addLine(line('a', 19));
    draw();
    expect(markOf('#cart-shipping-text')).toBe(
      'settings/cart#freeShippingRemaining',
    );
    expect(markOf('#cart-shipping-value')).toBe(
      'settings/cart#shippingPendingValue',
    );
    setQuantity('a', 2);
    draw();
    expect(markOf('#cart-shipping-text')).toBe(
      'settings/cart#freeShippingDone',
    );
    expect(markOf('#cart-shipping-value')).toBe(
      'settings/cart#shippingFreeValue',
    );
  });

  it('points "Deshacer" and its message to their texts', () => {
    addLine(line('a', 19));
    const removal = removeLine('a');
    draw({ removal });
    expect(markOf('#cart-undo-text')).toBe('settings/cart#undoRemoved');
    expect(markOf('#cart-undo-button')).toBe('settings/cart#undoLabel');
    addLine(line('a', 19));
    draw({ removal: emptyCart() });
    expect(markOf('#cart-undo-text')).toBe('settings/cart#undoCleared');
  });

  it('points each price note to the text it is made from', () => {
    const notes = noticeSentences(
      [
        { kind: 'removed', title: 'Whey', variantTitle: '' },
        {
          kind: 'price',
          title: 'Creatina',
          variantTitle: '',
          price: { amount: 5, currency: 'USD' },
        },
      ],
      copy,
    );
    draw({ notice: [...notes.keys()], noticeFields: notes });
    expect(
      [...document.querySelectorAll('#cart-notice p')].map((p) => [
        p.textContent,
        p.getAttribute('data-cms'),
      ]),
    ).toEqual([
      ['Se quitó Whey: ya no está disponible', 'settings/cart#itemRemoved'],
      [
        'Cambió el precio: Creatina ahora cuesta $5.00',
        'settings/cart#priceChanged',
      ],
    ]);
  });

  it('marks the sent screen and the past orders', () => {
    const lines = [line('a', 1), line('b', 2), line('c', 3), line('d', 4)];
    const sent = { ref: 'BF-2', createdAt: 0, lines };
    draw({
      lastOrders: [sent, { ref: 'BF-1', createdAt: 0, lines }],
      sentRef: 'BF-2',
      ordersExpanded: true,
    });
    expect(markOf('#cart-sent-ref')).toBe('none');
    expect(markOf('#cart-sent-lines li')).toBe('none');
    expect(markOf('#cart-sent-total')).toBe('none');
    expect(markOf('#cart-sent-more')).toBe('settings/cart#sentSummaryMore');
    expect(markOf('#cart-orders-label')).toBe('settings/cart#ordersHeading');
    expect(markOf('[data-order]')).toBe('none');
    expect(markOf('[data-reopen]')).toBe('settings/cart#orderStatusLabel');
  });
});
