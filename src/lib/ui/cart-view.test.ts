// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { addLine, cartLines, clearCart, setQuantity } from '../cart';
import type { CartCopy } from '../checkout/browser-config';
import type { CartLine } from '../commerce/types';
import {
  bindClear,
  byId,
  cartTotals,
  lineChange,
  lineFromControl,
  lineHtml,
  popBadge,
  renderCart,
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
  freeShippingRemaining: 'Te faltan {remaining} para envío gratis',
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
};
const view = { copy, threshold: 30 };

const MARKUP = `
  <span id="cart-count" class="hidden"></span>
  <button id="cart-clear" type="button" class="hidden"></button>
  <button id="cart-close" type="button"></button>
  <div id="cart-shipping-text"></div>
  <div id="cart-shipping-fill" style="width: 0%"></div>
  <div id="cart-lines"></div>
  <span id="cart-subtotal"></span>
  <span id="cart-shipping-value"></span>
  <span id="cart-total"></span>
  <button id="cart-checkout" type="button"></button>`;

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
    expect(text('cart-shipping-text')).toBe('Te faltan $30 para envío gratis');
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
    expect(text('cart-shipping-text')).toBe('Te faltan $1 para envío gratis');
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
});

describe('lineHtml', () => {
  it('shows the variant text only for a named variant', () => {
    expect(lineHtml(line('a', 19), copy)).toContain('Chocolate');
    expect(
      lineHtml({ ...line('a', 19), variantTitle: 'Default' }, copy),
    ).not.toContain('Default');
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
});

describe('popBadge', () => {
  it('does nothing when the element has no Web Animations', () => {
    const badge = document.createElement('span');
    expect(() => popBadge(badge)).not.toThrow();
  });
});
