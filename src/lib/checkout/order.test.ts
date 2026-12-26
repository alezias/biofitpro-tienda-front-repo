// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addLine,
  cartLines,
  clearCart,
  type LastOrder,
  lastOrders,
} from '../cart';
import type { CartLine } from '../commerce/types';
import type { WhatsAppBrowserSettings } from '../settings';
import {
  browserRandomBytes,
  newWhatsAppOrder,
  ORDER_REF_ALPHABET,
  orderLinkFor,
  orderRef,
  orderStatusUrl,
  placedOrderUrl,
  placeWhatsAppOrder,
  type RandomBytes,
} from './order';
import { whatsappTextUrl } from './whatsapp';

const line = (variantId: string, price: number, quantity = 1): CartLine => ({
  variantId,
  sku: `SKU-${variantId}`,
  productHandle: 'p',
  title: `Producto ${variantId}`,
  variantTitle: 'Default Title',
  price: { amount: price, currency: 'USD' },
  quantity,
});

const whatsapp = (): WhatsAppBrowserSettings => ({
  phone: '593986424406',
  header: 'Hola:',
  orderRefTemplate: 'Pedido: {ref}',
  orderStatusTemplate:
    '¡Hola BioFitPro! Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.',
  orderStatusDetailHeading: 'Detalle del pedido:',
  greetingTemplate: 'Hola',
  lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
  lineTemplateNoVariant: '- {qty} × {title} — {lineTotal} · {sku}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Envío: gratis (compra desde {threshold})',
  shippingPendingNote: 'Envío: se confirma por WhatsApp',
  contactTemplate: 'Contacto',
  contactTemplateNoName: 'Contacto sin nombre',
  offersTemplate: 'Ofertas',
  footer: '¡Gracias!',
  missingPhoneMessage: 'Sin número.',
  freeShippingThreshold: 30,
  orderPrefix: 'BF',
});

/** A random source that gives these bytes, whatever the length asked. */
const bytes =
  (...values: number[]): RandomBytes =>
  () =>
    values;

// Month 11 is December: local time, so the day does not depend on the time zone.
const DEC_19 = new Date(2026, 11, 19, 10, 0, 0);

describe('orderRef', () => {
  it('writes BF, the month and day, and four characters from the alphabet', () => {
    expect(orderRef(DEC_19, bytes(0, 1, 2, 3), 'BF')).toBe('BF-1219-ABCD');
  });

  it('pads a one-digit month and day with a zero', () => {
    expect(orderRef(new Date(2026, 0, 5), bytes(0, 0, 0, 0), 'BF')).toBe(
      'BF-0105-AAAA',
    );
    expect(orderRef(new Date(2026, 8, 9), bytes(0, 0, 0, 0), 'BF')).toBe(
      'BF-0909-AAAA',
    );
  });

  it('counts months from January as 01 and December as 12', () => {
    expect(orderRef(new Date(2026, 0, 31), bytes(0, 0, 0, 0), 'BF')).toBe(
      'BF-0131-AAAA',
    );
    expect(orderRef(new Date(2026, 11, 1), bytes(0, 0, 0, 0), 'BF')).toBe(
      'BF-1201-AAAA',
    );
  });

  it('maps every byte to one of the 32 characters, wrapping from 32 on', () => {
    for (let byte = 0; byte < 256; byte += 1) {
      const suffix = orderRef(DEC_19, bytes(byte, 0, 0, 0), 'BF').slice(8, 9);
      expect(suffix).toBe(ORDER_REF_ALPHABET[byte % 32]);
    }
  });

  it('uses each of the four bytes for its own position', () => {
    expect(orderRef(DEC_19, bytes(31, 30, 29, 28), 'BF')).toBe('BF-1219-9876');
    expect(orderRef(DEC_19, bytes(32, 33, 34, 35), 'BF')).toBe('BF-1219-ABCD');
  });

  it.each([
    ['another prefix', 'MAD', 'MAD-1219-ABCD'],
    ['no prefix', '', '1219-ABCD'],
  ])('starts with %s', (_, prefix, expected) => {
    expect(orderRef(DEC_19, bytes(0, 1, 2, 3), prefix)).toBe(expected);
  });

  it('has no prefix unless one is given', () => {
    expect(orderRef(DEC_19, bytes(0, 1, 2, 3))).toBe('1219-ABCD');
  });

  it('asks the random source for exactly four bytes', () => {
    const random = vi.fn<RandomBytes>(() => [0, 0, 0, 0]);
    orderRef(DEC_19, random, 'BF');
    expect(random).toHaveBeenCalledExactlyOnceWith(4);
  });

  it('has an alphabet of 32 distinct capitals and digits without 0, O, 1 and I', () => {
    expect(ORDER_REF_ALPHABET).toBe('ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
    expect(new Set(ORDER_REF_ALPHABET).size).toBe(32);
    for (const banned of ['0', 'O', '1', 'I']) {
      expect(ORDER_REF_ALPHABET).not.toContain(banned);
    }
    expect(ORDER_REF_ALPHABET).toMatch(/^[A-Z2-9]+$/);
  });

  it('gives the format BF-MMDD-XXXX with the real random source', () => {
    const ref = orderRef(DEC_19, undefined, 'BF');
    expect(ref).toMatch(/^BF-1219-[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{4}$/);
    expect(ref).toHaveLength(12);
  });

  it('does not repeat itself over many real draws', () => {
    const refs = new Set(Array.from({ length: 200 }, () => orderRef(DEC_19)));
    expect(refs.size).toBeGreaterThan(190);
  });
});

describe('browserRandomBytes', () => {
  it('gives the number of bytes asked for, each from 0 to 255', () => {
    const values = browserRandomBytes(16);
    expect(values).toHaveLength(16);
    expect(Array.from(values).every((n) => n >= 0 && n <= 255)).toBe(true);
  });

  it('asks the browser for random values', () => {
    const spy = vi.spyOn(crypto, 'getRandomValues');
    browserRandomBytes(4);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe('placeWhatsAppOrder', () => {
  const NOW = new Date(2026, 11, 19, 10, 0, 0).getTime();

  beforeEach(() => {
    clearCart();
    lastOrders.set([]);
  });

  it('gives a direct order its number and shipping line, and saves and empties nothing', () => {
    addLine(line('c', 9));
    const order = newWhatsAppOrder(
      [line('a', 20)],
      whatsapp(),
      NOW,
      bytes(0, 1, 2, 3),
    );
    expect(order).toEqual({
      ref: 'BF-1219-ABCD',
      url: whatsappTextUrl(
        '593986424406',
        [
          'Hola:',
          'Pedido: BF-1219-ABCD',
          '- 1 × Producto a — $20.00 · SKU-a',
          'Envío: se confirma por WhatsApp',
          'Total: $20.00',
          '¡Gracias!',
        ].join('\n'),
      ),
    });
    expect(cartLines.get()).toEqual([line('c', 9)]);
    expect(lastOrders.get()).toEqual([]);
  });

  it('builds the link with the reference, saves the order and empties the cart', () => {
    addLine(line('a', 20, 2));
    addLine(line('b', 5));
    const lines = cartLines.get();
    const placed = placeWhatsAppOrder(
      lines,
      whatsapp(),
      NOW,
      bytes(0, 1, 2, 3),
    );
    expect(placed.ref).toBe('BF-1219-ABCD');
    expect(placed.url).toBe(
      whatsappTextUrl(
        '593986424406',
        [
          'Hola:',
          'Pedido: BF-1219-ABCD',
          '- 2 × Producto a — $40.00 · SKU-a',
          '- 1 × Producto b — $5.00 · SKU-b',
          'Envío: gratis (compra desde $30.00)',
          'Total: $45.00',
          '¡Gracias!',
        ].join('\n'),
      ),
    );
    expect(cartLines.get()).toEqual([]);
    expect(lastOrders.get()).toEqual([
      {
        ref: 'BF-1219-ABCD',
        lines: [line('a', 20, 2), line('b', 5)],
        createdAt: NOW,
      },
    ]);
  });

  it('leaves the cart and the saved order untouched when the link cannot be built', () => {
    addLine(line('a', 20));
    const settings = { ...whatsapp(), phone: '' };
    expect(() =>
      placeWhatsAppOrder(cartLines.get(), settings, NOW, bytes(0, 0, 0, 0)),
    ).toThrow(new Error('Sin número.'));
    expect(cartLines.get()).toEqual([line('a', 20)]);
    expect(lastOrders.get()).toEqual([]);
  });

  it('keeps an earlier saved order when the new link fails', () => {
    lastOrders.set([
      { ref: 'BF-0101-OLD2', lines: [line('o', 1)], createdAt: Date.now() },
    ]);
    addLine(line('a', 20));
    expect(() =>
      placeWhatsAppOrder(cartLines.get(), { ...whatsapp(), phone: ' - ' }),
    ).toThrow('Sin número.');
    expect(lastOrders.get().map((o) => o.ref)).toEqual(['BF-0101-OLD2']);
    expect(cartLines.get()).toEqual([line('a', 20)]);
  });

  it('puts the new order in front of an earlier saved order', () => {
    lastOrders.set([
      { ref: 'BF-0101-OLD2', lines: [line('o', 1)], createdAt: NOW - 1000 },
    ]);
    addLine(line('a', 20));
    placeWhatsAppOrder(cartLines.get(), whatsapp(), NOW, bytes(0, 0, 0, 0));
    expect(lastOrders.get().map((o) => o.ref)).toEqual([
      'BF-1219-AAAA',
      'BF-0101-OLD2',
    ]);
  });

  it("takes the reference prefix from the store's settings", () => {
    const settings = { ...whatsapp(), orderPrefix: 'MAD' };
    expect(
      newWhatsAppOrder([line('a', 20)], settings, NOW, bytes(0, 0, 0, 0)).ref,
    ).toBe('MAD-1219-AAAA');
  });

  it('leaves the reference line out when the template is empty', () => {
    addLine(line('a', 20));
    const { url, ref } = placeWhatsAppOrder(
      cartLines.get(),
      { ...whatsapp(), orderRefTemplate: '' },
      NOW,
      bytes(0, 0, 0, 0),
    );
    expect(decodeURIComponent(url)).not.toContain(ref);
    expect(lastOrders.get()[0]?.ref).toBe(ref);
  });

  it('uses the current time and the real random source by default', () => {
    addLine(line('a', 20));
    const before = Date.now();
    const { ref } = placeWhatsAppOrder(cartLines.get(), whatsapp());
    expect(ref).toMatch(/^BF-\d{4}-[A-Z2-9]{4}$/);
    const stamp = lastOrders.get()[0]?.createdAt ?? 0;
    expect(stamp).toBeGreaterThanOrEqual(before);
    expect(stamp).toBeLessThanOrEqual(Date.now());
  });
});

describe('placedOrderUrl', () => {
  beforeEach(() => {
    clearCart();
    lastOrders.set([]);
  });

  it('rebuilds the same link as the click, with the same message and reference', () => {
    addLine(line('a', 20, 2));
    const placed = placeWhatsAppOrder(
      cartLines.get(),
      whatsapp(),
      Date.now(),
      bytes(7, 8, 9, 10),
    );
    const order = lastOrders.get()[0];
    if (!order) throw new Error('the order was not saved');
    expect(placedOrderUrl(order, whatsapp())).toBe(placed.url);
  });

  it('rebuilds each saved order with its own lines and reference, never another order', () => {
    addLine(line('a', 20, 2));
    const first = placeWhatsAppOrder(
      cartLines.get(),
      whatsapp(),
      Date.now(),
      bytes(0, 0, 0, 0),
    );
    addLine(line('b', 7));
    const second = placeWhatsAppOrder(
      cartLines.get(),
      whatsapp(),
      Date.now(),
      bytes(1, 1, 1, 1),
    );
    addLine(line('c', 3));
    const [newest, oldest] = lastOrders.get();
    if (!newest || !oldest) throw new Error('two orders were not saved');
    expect(placedOrderUrl(newest, whatsapp())).toBe(second.url);
    expect(placedOrderUrl(oldest, whatsapp())).toBe(first.url);
    expect(first.url).not.toBe(second.url);
  });

  it('throws the missing-number message when the store has no number', () => {
    const order = { ref: 'BF-1219-ABCD', lines: [line('a', 20)], createdAt: 1 };
    expect(() => placedOrderUrl(order, { ...whatsapp(), phone: '' })).toThrow(
      'Sin número.',
    );
  });
});

describe('orderStatusUrl', () => {
  const order = (): LastOrder => ({
    ref: 'BF-1219-K7QX',
    lines: [line('a', 20, 2), line('b', 5)],
    createdAt: new Date(2026, 11, 19, 11, 5).getTime(),
  });

  it('opens the store chat with the status message of that order', () => {
    expect(orderStatusUrl(order(), whatsapp())).toBe(
      whatsappTextUrl(
        '593986424406',
        [
          '¡Hola BioFitPro! Quiero consultar mi pedido BF-1219-K7QX del 19/12 a las 11:05. No es un pedido nuevo.',
          '',
          'Detalle del pedido:',
          '- 2 × Producto a — $40.00 · SKU-a',
          '- 1 × Producto b — $5.00 · SKU-b',
          'Total: $45.00',
          '¡Gracias!',
        ].join('\n'),
      ),
    );
  });

  it('is not the link of the sent panel, which carries the full order', () => {
    const status = decodeURIComponent(orderStatusUrl(order(), whatsapp()));
    const full = decodeURIComponent(placedOrderUrl(order(), whatsapp()));
    expect(status).not.toBe(full);
    expect(full).toContain('Pedido: BF-1219-K7QX');
    expect(status).not.toContain('Pedido: BF-1219-K7QX');
    expect(status).toContain('No es un pedido nuevo.');
    expect(full).not.toContain('No es un pedido nuevo.');
  });

  it("uses each order's own lines and reference", () => {
    const other = { ...order(), ref: 'BF-1218-Q2HW', lines: [line('z', 9)] };
    const text = decodeURIComponent(orderStatusUrl(other, whatsapp()));
    expect(text).toContain('BF-1218-Q2HW');
    expect(text).toContain('Producto z');
    expect(text).not.toContain('Producto a');
  });

  it('throws the missing-number message when the store has no number', () => {
    expect(() => orderStatusUrl(order(), { ...whatsapp(), phone: '' })).toThrow(
      'Sin número.',
    );
    expect(() =>
      orderStatusUrl(order(), { ...whatsapp(), phone: ' - ' }),
    ).toThrow('Sin número.');
  });
});

describe('orderLinkFor', () => {
  const order = (): LastOrder => ({
    ref: 'BF-1219-K7QX',
    lines: [line('a', 20, 2), line('b', 5)],
    createdAt: new Date(2026, 11, 19, 11, 5).getTime(),
  });

  it('gives the sent panel the link of the full order', () => {
    expect(orderLinkFor('sent', order(), whatsapp())).toBe(
      placedOrderUrl(order(), whatsapp()),
    );
  });

  it('gives a row of the earlier orders the link of the status message', () => {
    expect(orderLinkFor('listed', order(), whatsapp())).toBe(
      orderStatusUrl(order(), whatsapp()),
    );
  });

  it('sends the full order with its reference to the sent panel, and only the question to a row', () => {
    const sent = decodeURIComponent(orderLinkFor('sent', order(), whatsapp()));
    const listed = decodeURIComponent(
      orderLinkFor('listed', order(), whatsapp()),
    );
    expect(sent).toContain('Pedido: BF-1219-K7QX');
    expect(sent).not.toContain('No es un pedido nuevo.');
    expect(listed).toContain('No es un pedido nuevo.');
    expect(listed).not.toContain('Pedido: BF-1219-K7QX');
  });

  it.each(['sent', 'listed'] as const)(
    'throws the missing-number message for %s when the store has no number',
    (kind) => {
      expect(() =>
        orderLinkFor(kind, order(), { ...whatsapp(), phone: '' }),
      ).toThrow('Sin número.');
    },
  );
});
