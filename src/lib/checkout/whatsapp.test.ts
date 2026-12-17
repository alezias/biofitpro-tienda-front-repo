import { describe, expect, it } from 'vitest';
import defaults from '../../data/settings/whatsapp.json';
import type { CartLine } from '../commerce/types';
import {
  formatMoney,
  type WhatsAppSettings,
  whatsappCheckoutUrl,
  whatsappOrderMessage,
  whatsappPhone,
} from './whatsapp';

const settings: WhatsAppSettings = { ...defaults, phone: '+1 (555) 010-0000' };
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
        "Hi! I'd like to order:",
        '',
        '• 2 × Whey Protein (Chocolate) — SKU BFP-PRO-001-CHOC — $56.00',
        '• 1 × Creatina — SKU BFP-CRE-001 — $19.00',
        '',
        'Total: $75.00',
        'Thanks!',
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

describe('whatsappCheckoutUrl', () => {
  it('uses the digits of the phone and URL-encodes the message', () => {
    const url = whatsappCheckoutUrl(lines, settings);
    expect(url.startsWith('https://wa.me/15550100000?text=')).toBe(true);
    expect(decodeURIComponent(url.split('?text=')[1] as string)).toBe(
      whatsappOrderMessage(lines, settings),
    );
  });

  it('throws the configured message when there is no phone', () => {
    expect(() => whatsappCheckoutUrl(lines, defaults)).toThrow(
      defaults.missingPhoneMessage,
    );
  });
});

describe('helpers', () => {
  it('whatsappPhone keeps digits only', () => {
    expect(whatsappPhone('+593 99 123 4567')).toBe('593991234567');
  });

  it('formatMoney falls back for an unknown currency code', () => {
    expect(formatMoney(5, 'USD')).toBe('$5.00');
    expect(formatMoney(5, 'not-a-code')).toBe('5.00 not-a-code');
  });
});
