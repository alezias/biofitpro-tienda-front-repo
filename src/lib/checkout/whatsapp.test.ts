import { describe, expect, it } from 'vitest';
import type { CartLine } from '../commerce/types';
import type { WhatsAppSettings } from '../settings/schema';
import {
  cartCheckoutUrl,
  formatMoney,
  formatPhoneDisplay,
  whatsappCheckoutUrl,
  whatsappOrderMessage,
  whatsappPhone,
  whatsappTextUrl,
} from './whatsapp';

/** The values of the WhatsApp settings file. */
const defaults: WhatsAppSettings = {
  phone: '593986424406',
  header: '¡Hola BioFitPro! Quiero hacer este pedido:',
  greetingTemplate: '¡Hola BioFitPro! Quiero hacer un pedido.',
  lineTemplate: '• {qty} × {title} ({variant}) — SKU {sku} — {lineTotal}',
  lineTemplateNoVariant: '• {qty} × {title} — SKU {sku} — {lineTotal}',
  totalTemplate: 'Total: {total}',
  shippingFreeNote: 'Envío: gratis (compra desde {threshold})',
  shippingPendingNote: 'Envío: se confirma por WhatsApp',
  contactTemplate: '¡Hola BioFitPro! Soy {name} ({phone}). {message}',
  offersTemplate:
    '¡Hola BioFitPro! Quiero recibir ofertas y combos en este número: {phone}',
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
  it('lists each item with variant, SKU and line total, then the total', () => {
    expect(whatsappOrderMessage(lines, settings)).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '',
        '• 2 × Whey Protein (Chocolate) — SKU BFP-PRO-001-CHOC — $56.00',
        '• 1 × Creatina — SKU BFP-CRE-001 — $19.00',
        '',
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
    ).toBe('Pedido:\n\nBFP-PRO-001-CHOC x2 @ $28.00\n\n= $56.00');
  });

  it('falls back to the variant id for a line saved before SKUs existed', () => {
    const { sku: _sku, ...old } = lines[0] as CartLine;
    expect(whatsappOrderMessage([old], settings)).toContain('SKU p1v2');
  });

  it('keeps accents, symbols and long carts intact', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      ...lines[0],
      variantId: `v${i}`,
      title: `Proteína Ñandú & Co. #${i}`,
    })) as CartLine[];
    const message = whatsappOrderMessage(many, settings);
    expect(message).toContain('Proteína Ñandú & Co. #39');
    expect(message.split('\n').filter((l) => l.startsWith('•'))).toHaveLength(
      40,
    );
  });
});

describe('order message sizes and characters', () => {
  const withTitle = (title: string, quantity = 1): CartLine =>
    ({ ...lines[0], variantId: title, title, quantity }) as CartLine;

  it('writes one item line for a one-line cart', () => {
    const message = whatsappOrderMessage([lines[0] as CartLine], settings);
    expect(message.split('\n').filter((l) => l.startsWith('•'))).toHaveLength(
      1,
    );
  });

  it('writes one item line for each of 30 lines', () => {
    const thirty = Array.from({ length: 30 }, (_, i) =>
      withTitle(`Producto ${i}`),
    );
    const message = whatsappOrderMessage(thirty, settings);
    expect(message.split('\n').filter((l) => l.startsWith('•'))).toHaveLength(
      30,
    );
    expect(message).toContain('Total: $840.00');
  });

  it('uses the no-variant template for the Default variant', () => {
    const message = whatsappOrderMessage([lines[1] as CartLine], settings);
    expect(message).toContain('• 1 × Creatina — SKU BFP-CRE-001 — $19.00');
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
        '',
        '• 1 × Whey Protein (Chocolate) — SKU BFP-PRO-001-CHOC — $30.00',
        '',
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
        '',
        '• 1 × Whey Protein (Chocolate) — SKU BFP-PRO-001-CHOC — $29.99',
        '',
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
