import { describe, expect, it } from 'vitest';
import type { CartLine } from '../commerce/types';
import { formatMoney } from '../money';
import type { WhatsAppSettings } from '../settings/schema';
import {
  cartCheckoutUrl,
  formatPhoneDisplay,
  orderStatusMessage,
  whatsappCheckoutUrl,
  whatsappOrderMessage,
  whatsappPhone,
  whatsappTextUrl,
} from './whatsapp';

/** The values of the WhatsApp settings file. */
const defaults: WhatsAppSettings = {
  phone: '593986424406',
  header: '¡Hola BioFitPro! Quiero hacer este pedido:',
  orderRefTemplate: 'Pedido: {ref}',
  orderStatusTemplate:
    '¡Hola BioFitPro! Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.',
  orderStatusDetailHeading: 'Detalle del pedido:',
  greetingTemplate: '¡Hola BioFitPro! Quiero hacer un pedido.',
  lineTemplate: '- {qty} × {title} ({variant}) — {lineTotal} · {sku}',
  lineTemplateNoVariant: '- {qty} × {title} — {lineTotal} · {sku}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Envío: gratis (compra desde {threshold})',
  shippingPendingNote: 'Envío: se confirma por WhatsApp',
  contactTemplate: '¡Hola BioFitPro! Soy {name}. {message}',
  contactTemplateNoName: '¡Hola BioFitPro! {message}',
  offersTemplate:
    '¡Hola BioFitPro! Quiero recibir ofertas y combos por WhatsApp.',
  footer: '¡Gracias!',
  missingPhoneMessage:
    'El pedido por WhatsApp aún no está configurado: añade el número de la tienda en los ajustes de WhatsApp.',
};
const settings: WhatsAppSettings = { ...defaults, phone: '+593 98 642 4406' };
const usd = (amount: number) => ({ amount, currency: 'USD' });
const lines: CartLine[] = [
  {
    variantId: 'p1v2',
    sku: 'BFP-PRO-001-CHOC',
    productHandle: 'whey',
    title: 'Whey Protein',
    variantTitle: 'Chocolate',
    price: usd(28),
    quantity: 2,
  },
  {
    variantId: 'p6v1',
    sku: 'BFP-CRE-001',
    productHandle: 'creatina',
    title: 'Creatina',
    variantTitle: 'Default',
    price: usd(19),
    quantity: 1,
  },
];

describe('whatsappOrderMessage', () => {
  it('lists each item with variant, line total and code, then the total, with no blank line', () => {
    expect(whatsappOrderMessage(lines, settings)).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        '- 1 × Creatina — $19.00 · BFP-CRE-001',
        'Total: $75.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('takes its templates from the settings, with {unitPrice} available', () => {
    expect(
      whatsappOrderMessage(lines.slice(0, 1), {
        ...settings,
        header: 'Pedido:',
        lineTemplate: '{sku} x{qty} @ {unitPrice}',
        totalTemplate: '= {total}',
        footer: '',
      }),
    ).toBe('Pedido:\nBFP-PRO-001-CHOC x2 @ $28.00\n= $56.00');
  });

  it('falls back to the variant id for a line saved before SKUs existed', () => {
    const { sku: _sku, ...old } = lines[0] as CartLine;
    expect(whatsappOrderMessage([old], settings)).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '- 2 × Whey Protein (Chocolate) — $56.00 · p1v2',
        'Total: $56.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('keeps accents, symbols and long carts intact', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      ...lines[0],
      variantId: `v${i}`,
      title: `Proteína Ñandú & Co. #${i}`,
    })) as CartLine[];
    const message = whatsappOrderMessage(many, settings);
    expect(message).toContain('Proteína Ñandú & Co. #39');
    expect(message.split('\n').filter((l) => l.startsWith('- '))).toHaveLength(
      40,
    );
  });
});

describe('order reference line', () => {
  it('puts the line right after the header, before the items', () => {
    expect(
      whatsappOrderMessage(lines, settings, undefined, 'BF-1219-K7QX'),
    ).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        'Pedido: BF-1219-K7QX',
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        '- 1 × Creatina — $19.00 · BFP-CRE-001',
        'Total: $75.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('takes the line from the template, with {ref} filled in', () => {
    const message = whatsappOrderMessage(
      lines.slice(0, 1),
      { ...settings, orderRefTemplate: 'Ref. {ref} (gracias)' },
      undefined,
      'BF-0101-AAAA',
    );
    expect(message.split('\n')[1]).toBe('Ref. BF-0101-AAAA (gracias)');
  });

  it('leaves the line out when the template is only spaces, with no blank line in its place', () => {
    const withSpaces = whatsappOrderMessage(
      lines.slice(0, 1),
      { ...settings, orderRefTemplate: '   ' },
      undefined,
      'BF-1219-K7QX',
    );
    expect(withSpaces).toBe(whatsappOrderMessage(lines.slice(0, 1), settings));
    expect(withSpaces.split('\n').every((line) => line.trim() !== '')).toBe(
      true,
    );
  });

  it('leaves the line out when the template is empty', () => {
    expect(
      whatsappOrderMessage(
        lines.slice(0, 1),
        { ...settings, orderRefTemplate: '' },
        undefined,
        'BF-1219-K7QX',
      ),
    ).toBe(whatsappOrderMessage(lines.slice(0, 1), settings));
  });

  it('writes no line when the order has no reference', () => {
    const message = whatsappOrderMessage(lines, settings);
    expect(message).not.toContain('Pedido:');
    expect(message.split('\n')[1]).toBe(
      '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
    );
  });

  it('keeps the line with the shipping line and the total', () => {
    expect(
      whatsappOrderMessage(lines, settings, { threshold: 30 }, 'BF-1219-K7QX'),
    ).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        'Pedido: BF-1219-K7QX',
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        '- 1 × Creatina — $19.00 · BFP-CRE-001',
        'Envío: gratis (compra desde $30.00)',
        'Total: $75.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('reaches the checkout links', () => {
    const text = (url: string) =>
      decodeURIComponent(url.split('?text=')[1] as string);
    expect(
      text(whatsappCheckoutUrl(lines, settings, undefined, 'BF-1219-K7QX')),
    ).toContain('\nPedido: BF-1219-K7QX\n');
    expect(
      text(
        cartCheckoutUrl(
          lines,
          { ...settings, freeShippingThreshold: 30 },
          'BF-1219-K7QX',
        ),
      ),
    ).toContain('\nPedido: BF-1219-K7QX\n');
  });

  it('has no reference line in a link built without one', () => {
    const url = cartCheckoutUrl(lines, {
      ...settings,
      freeShippingThreshold: 30,
    });
    expect(decodeURIComponent(url)).not.toContain('Pedido:');
  });
});

describe('order message sizes and characters', () => {
  const withTitle = (title: string, quantity = 1): CartLine =>
    ({ ...lines[0], variantId: title, title, quantity }) as CartLine;

  it('writes one item line for a one-line cart', () => {
    const message = whatsappOrderMessage([lines[0] as CartLine], settings);
    expect(message).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        'Total: $56.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('writes one item line for each of 30 lines', () => {
    const thirty = Array.from({ length: 30 }, (_, i) =>
      withTitle(`Producto ${i}`),
    );
    const message = whatsappOrderMessage(thirty, settings);
    expect(message.split('\n').filter((l) => l.startsWith('- '))).toHaveLength(
      30,
    );
    expect(message).toContain('Total: $840.00');
  });

  it('uses the no-variant template for the Default variant', () => {
    const message = whatsappOrderMessage([lines[1] as CartLine], settings);
    expect(message).toContain('- 1 × Creatina — $19.00 · BFP-CRE-001');
    expect(message).not.toContain('(Default)');
  });

  it('keeps plus signs and emoji in a title through the link', () => {
    const url = whatsappCheckoutUrl([withTitle('Pre + Post 💪')], settings);
    expect(decodeURIComponent(url.split('?text=')[1] as string)).toContain(
      'Pre + Post 💪',
    );
  });

  // The link has no limit in the code. Above about 2,000 characters some phones may cut it, so the
  // length is in the test name and a longer link warns in the test output without failing it.
  const longLink = whatsappCheckoutUrl(
    Array.from({ length: 30 }, (_, i) =>
      withTitle(`Proteína Ñandú & #${i}`, 2),
    ),
    settings,
  );
  it(`a 30-line cart link is ${longLink.length} characters`, () => {
    if (longLink.length > 2000)
      console.warn(`WhatsApp link is ${longLink.length} characters`);
    expect(longLink.startsWith('https://wa.me/593986424406?text=')).toBe(true);
  });
});

describe('cartCheckoutUrl', () => {
  it('writes the shipping line at the store threshold', () => {
    const url = cartCheckoutUrl(oneWhey(30), {
      ...settings,
      freeShippingThreshold: 30,
    });
    expect(decodeURIComponent(url.split('?text=')[1] as string)).toContain(
      'Envío: gratis (compra desde $30.00)',
    );
  });

  it('writes the pending note below the threshold', () => {
    const url = cartCheckoutUrl(oneWhey(29.99), {
      ...settings,
      freeShippingThreshold: 30,
    });
    expect(decodeURIComponent(url.split('?text=')[1] as string)).toContain(
      'Envío: se confirma por WhatsApp',
    );
  });
});

describe('cartCheckoutUrl with no free shipping or a threshold of 0', () => {
  const message = (freeShippingThreshold: number | null) => {
    const url = cartCheckoutUrl(oneWhey(500), {
      ...settings,
      freeShippingThreshold,
    });
    return decodeURIComponent(url.split('?text=')[1] as string);
  };

  it('says nothing of free shipping when the store has none', () => {
    expect(message(null)).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '- 1 × Whey Protein (Chocolate) — $500.00 · BFP-PRO-001-CHOC',
        'Envío: se confirma por WhatsApp',
        'Total: $500.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('writes the free note for a threshold of 0', () => {
    expect(message(0)).toContain('Envío: gratis (compra desde $0.00)');
  });
});

describe('whatsappCheckoutUrl', () => {
  it('uses the digits of the phone and URL-encodes the message', () => {
    const url = whatsappCheckoutUrl(lines, settings);
    expect(url.startsWith('https://wa.me/593986424406?text=')).toBe(true);
    expect(decodeURIComponent(url.split('?text=')[1] as string)).toBe(
      whatsappOrderMessage(lines, settings),
    );
  });

  it('throws the configured message when there is no phone', () => {
    expect(() =>
      whatsappCheckoutUrl(lines, { ...defaults, phone: '' }),
    ).toThrow(defaults.missingPhoneMessage);
  });
});

const whey = lines[0] as CartLine;
const oneWhey = (amount: number): CartLine[] => [
  { ...whey, price: usd(amount), quantity: 1 },
];

describe('shipping line', () => {
  it('reads the free note at exactly the threshold', () => {
    expect(whatsappOrderMessage(oneWhey(30), settings, { threshold: 30 })).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '- 1 × Whey Protein (Chocolate) — $30.00 · BFP-PRO-001-CHOC',
        'Envío: gratis (compra desde $30.00)',
        'Total: $30.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('reads the pending note one cent below the threshold', () => {
    expect(
      whatsappOrderMessage(oneWhey(29.99), settings, { threshold: 30 }),
    ).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '- 1 × Whey Protein (Chocolate) — $29.99 · BFP-PRO-001-CHOC',
        'Envío: se confirma por WhatsApp',
        'Total: $29.99',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('passes the shipping line into the checkout link', () => {
    const url = whatsappCheckoutUrl(oneWhey(30), settings, { threshold: 30 });
    expect(decodeURIComponent(url.split('?text=')[1] as string)).toBe(
      whatsappOrderMessage(oneWhey(30), settings, { threshold: 30 }),
    );
  });
});

describe('whatsappTextUrl', () => {
  it('encodes accents, ampersand, hash, plus, emoji and new lines', () => {
    expect(whatsappTextUrl('593986424406', 'Ñandú & #1 + 😀\nLínea')).toBe(
      'https://wa.me/593986424406?text=%C3%91and%C3%BA%20%26%20%231%20%2B%20%F0%9F%98%80%0AL%C3%ADnea',
    );
  });

  it('keeps only the digits of the phone', () => {
    expect(whatsappTextUrl('+593 98 642 4406', 'Hola')).toBe(
      'https://wa.me/593986424406?text=Hola',
    );
  });
});

const STORE_PHONE = '593986424406';

describe('formatPhoneDisplay', () => {
  it.each([
    ['593986424406', '0986424406'],
    ['+593 98 642 4406', '0986424406'],
    // Built from the one store number so no other number appears in the repo.
    [STORE_PHONE.slice(0, -1), `+${STORE_PHONE.slice(0, -1)}`],
    [`${STORE_PHONE}1`, `+${STORE_PHONE}1`],
    [`1${STORE_PHONE}`, `+1${STORE_PHONE}`],
    [STORE_PHONE.replace(/^593/, '1'), `+${STORE_PHONE.replace(/^593/, '1')}`],
    ['', ''],
  ])('shows %j as %j', (phone, shown) => {
    expect(formatPhoneDisplay(phone)).toBe(shown);
  });
});

describe('helpers', () => {
  it('whatsappPhone keeps digits only', () => {
    expect(whatsappPhone('+593 98 642 4406')).toBe(STORE_PHONE);
  });

  it('formatMoney falls back for an unknown currency code', () => {
    expect(formatMoney(5, 'USD')).toBe('$5.00');
    expect(formatMoney(5, 'not-a-code')).toBe('5.00 not-a-code');
  });
});

describe('orderStatusMessage', () => {
  const at = (day: number, month: number, hour: number, minute: number) =>
    new Date(2026, month - 1, day, hour, minute).getTime();
  const order = (createdAt = at(19, 12, 11, 5)) => ({
    ref: 'BF-1219-K7QX',
    lines,
    createdAt,
  });

  it('names the order, says it is not a new one and repeats the detail', () => {
    expect(orderStatusMessage(order(), settings)).toBe(
      [
        '¡Hola BioFitPro! Quiero consultar mi pedido BF-1219-K7QX del 19/12 a las 11:05. No es un pedido nuevo.',
        '',
        'Detalle del pedido:',
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        '- 1 × Creatina — $19.00 · BFP-CRE-001',
        'Total: $75.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('has no shipping line and no reference line', () => {
    const text = orderStatusMessage(order(), settings);
    expect(text).not.toContain('Envío');
    expect(text).not.toContain('Pedido: ');
    expect(text).not.toContain('hacer este pedido');
  });

  it('uses the item line with the variant for a named variant and the one without for Default', () => {
    const text = orderStatusMessage(order(), settings).split('\n');
    expect(text).toContain(
      '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
    );
    expect(text).toContain('- 1 × Creatina — $19.00 · BFP-CRE-001');
  });

  it('takes the item lines from the templates, and the SKU falls back to the variant id', () => {
    const noSku = [{ ...(lines[0] as CartLine), sku: undefined }];
    const text = orderStatusMessage(
      { ref: 'R1', lines: noSku, createdAt: at(1, 1, 0, 0) },
      { ...settings, lineTemplate: '- {qty}x {title} [{sku}] {unitPrice}' },
    );
    expect(text).toContain('- 2x Whey Protein [p1v2] $28.00');
  });

  it.each([
    [at(5, 3, 9, 7), '05/03', '09:07'],
    [at(1, 1, 0, 5), '01/01', '00:05'],
    [at(31, 12, 23, 59), '31/12', '23:59'],
    [at(9, 10, 12, 0), '09/10', '12:00'],
    [at(10, 9, 1, 10), '10/09', '01:10'],
  ])(
    'writes the day and month, then the hour, of %i as %s at %s',
    (createdAt, date, time) => {
      expect(
        orderStatusMessage(order(createdAt), settings).split('\n')[0],
      ).toBe(
        `¡Hola BioFitPro! Quiero consultar mi pedido BF-1219-K7QX del ${date} a las ${time}. No es un pedido nuevo.`,
      );
    },
  );

  it('takes the first line from the template with every placeholder filled, and leaves others alone', () => {
    const text = orderStatusMessage(order(at(2, 4, 8, 3)), {
      ...settings,
      orderStatusTemplate: '{ref}|{date}|{time}|{ref}|{other}',
    });
    expect(text.split('\n')[0]).toBe(
      'BF-1219-K7QX|02/04|08:03|BF-1219-K7QX|{other}',
    );
  });

  it('writes exactly one blank line, between the question and the detail heading', () => {
    const rows = orderStatusMessage(order(), settings).split('\n');
    expect(rows[0]).toContain('No es un pedido nuevo.');
    expect(rows[1]).toBe('');
    expect(rows[2]).toBe('Detalle del pedido:');
    expect(rows.filter((l) => l.trim() === '')).toEqual(['']);
  });

  it('leaves the heading out when it is empty, and the items follow the first line directly', () => {
    const rows = orderStatusMessage(order(), {
      ...settings,
      orderStatusDetailHeading: '',
    }).split('\n');
    expect(rows).toEqual([
      '¡Hola BioFitPro! Quiero consultar mi pedido BF-1219-K7QX del 19/12 a las 11:05. No es un pedido nuevo.',
      '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
      '- 1 × Creatina — $19.00 · BFP-CRE-001',
      'Total: $75.00',
      '¡Gracias!',
    ]);
  });

  it('writes a heading of only spaces as no line', () => {
    const rows = orderStatusMessage(order(), {
      ...settings,
      orderStatusDetailHeading: '   ',
    }).split('\n');
    expect(rows[1]).toBe(
      '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
    );
  });

  it('starts with the detail, with no blank line, when the question is empty', () => {
    const text = orderStatusMessage(order(), {
      ...settings,
      orderStatusTemplate: '',
    });
    expect(text.split('\n')[0]).toBe('Detalle del pedido:');
  });

  it('ends with the total when the footer is empty', () => {
    const text = orderStatusMessage(order(), { ...settings, footer: '' });
    expect(text.endsWith('Total: $75.00')).toBe(true);
  });

  it('formats the total in the currency of the first line', () => {
    const euro = [
      { ...(lines[1] as CartLine), price: { amount: 10, currency: 'EUR' } },
    ];
    const text = orderStatusMessage(
      { ref: 'R1', lines: euro, createdAt: at(1, 1, 1, 1) },
      settings,
    );
    expect(text).toContain('Total: €10.00');
  });

  it('writes no items and a zero total for an order with no lines', () => {
    const text = orderStatusMessage(
      { ref: 'R1', lines: [], createdAt: at(1, 1, 1, 1) },
      settings,
    );
    expect(text.split('\n').slice(2)).toEqual([
      'Detalle del pedido:',
      'Total: $0.00',
      '¡Gracias!',
    ]);
  });

  it('writes the reference line, the items and the total, with no blank line', () => {
    expect(whatsappOrderMessage(lines, settings, undefined, 'R1')).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        'Pedido: R1',
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        '- 1 × Creatina — $19.00 · BFP-CRE-001',
        'Total: $75.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });
});

describe('message layout', () => {
  const at = new Date(2026, 11, 19, 11, 5).getTime();
  const status = (heading: string, footer: string) =>
    orderStatusMessage(
      { ref: 'BF-1219-K7QX', lines, createdAt: at },
      { ...settings, orderStatusDetailHeading: heading, footer },
    );
  const blanks = (text: string) =>
    text.split('\n').filter((l) => l.trim() === '');

  it('writes the order message with the first item and the last total on the first and last line', () => {
    expect(
      whatsappOrderMessage(
        lines,
        { ...settings, header: '', orderRefTemplate: '', footer: '' },
        { threshold: 30 },
        'BF-1219-K7QX',
      ),
    ).toBe(
      [
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        '- 1 × Creatina — $19.00 · BFP-CRE-001',
        'Envío: gratis (compra desde $30.00)',
        'Total: $75.00',
      ].join('\n'),
    );
  });

  it('writes the status message with an empty heading and footer as the first line, then the items and total', () => {
    expect(status('', '')).toBe(
      [
        '¡Hola BioFitPro! Quiero consultar mi pedido BF-1219-K7QX del 19/12 a las 11:05. No es un pedido nuevo.',
        '- 2 × Whey Protein (Chocolate) — $56.00 · BFP-PRO-001-CHOC',
        '- 1 × Creatina — $19.00 · BFP-CRE-001',
        'Total: $75.00',
      ].join('\n'),
    );
  });

  it('writes no blank line in the order message, and exactly one in the status message', () => {
    expect(
      blanks(
        whatsappOrderMessage(
          lines,
          settings,
          { threshold: 30 },
          'BF-1219-K7QX',
        ),
      ),
    ).toEqual([]);
    expect(blanks(status('Detalle del pedido:', '¡Gracias!'))).toEqual(['']);
  });

  it('writes no blank line in the status message when the heading is empty', () => {
    expect(blanks(status('', '¡Gracias!'))).toEqual([]);
  });

  it('never writes the old bullet or the word SKU in either message', () => {
    const texts = [
      whatsappOrderMessage(lines, settings, { threshold: 30 }, 'BF-1219-K7QX'),
      status('Detalle del pedido:', '¡Gracias!'),
    ];
    for (const text of texts) {
      expect(text).not.toContain('•');
      expect(text).not.toContain('SKU');
    }
  });
});
