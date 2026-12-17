import { describe, expect, it } from 'vitest';
import { CART } from '../../constants/components';
import { whatsappForBrowser } from '../settings';
import {
  parseCartCopy,
  parseWhatsAppSettings,
  readCartConfig,
} from './browser-config';
import {
  whatsappCheckoutUrl,
  whatsappOrderMessage,
  whatsappTextUrl,
} from './whatsapp';

const layoutData = () => ({
  whatsapp: JSON.stringify(whatsappForBrowser()),
  cartCopy: JSON.stringify(CART),
});

describe('readCartConfig', () => {
  it('reads what the layout writes into the body', () => {
    expect(readCartConfig(layoutData())).toEqual({
      whatsapp: whatsappForBrowser(),
      copy: CART,
    });
  });

  it('sends the checkout link to the one number, through whatsappTextUrl', () => {
    const { whatsapp } = readCartConfig(layoutData());
    const line = {
      variantId: 'v1',
      productHandle: 'p',
      title: 'Whey',
      variantTitle: 'Default Title',
      price: { amount: 10, currency: 'USD' },
      quantity: 1,
    };
    expect(whatsapp.phone).toBe('593986424406');
    expect(whatsappCheckoutUrl([line], whatsapp)).toBe(
      whatsappTextUrl('593986424406', whatsappOrderMessage([line], whatsapp)),
    );
    expect(whatsappCheckoutUrl([line], whatsapp).split('?')[0]).toBe(
      'https://wa.me/593986424406',
    );
  });

  it('names the attribute that is missing', () => {
    expect(() => readCartConfig({ cartCopy: '{}' })).toThrow(
      /^data-whatsapp is missing from <body>$/,
    );
    expect(() =>
      readCartConfig({ whatsapp: JSON.stringify(whatsappForBrowser()) }),
    ).toThrow(/^data-cart-copy is missing from <body>$/);
  });
});

describe('parseWhatsAppSettings', () => {
  it('accepts the settings with the one number', () => {
    expect(parseWhatsAppSettings(layoutData().whatsapp).phone).toBe(
      '593986424406',
    );
  });

  it('refuses a key that is missing', () => {
    const text = JSON.stringify({
      ...whatsappForBrowser(),
      freeShippingThreshold: undefined,
    });
    expect(() => parseWhatsAppSettings(text)).toThrow(
      /^data-whatsapp: "freeShippingThreshold" must be a number$/,
    );
  });

  it('refuses a key of the wrong type', () => {
    const text = JSON.stringify({
      ...whatsappForBrowser(),
      phone: 593986424406,
    });
    expect(() => parseWhatsAppSettings(text)).toThrow(
      /^data-whatsapp: "phone" must be a string$/,
    );
  });

  it.each(['["a"]', 'null', '"text"', '5'])(
    'refuses %s, which is not an object',
    (text) => {
      expect(() => parseWhatsAppSettings(text)).toThrow(
        /^data-whatsapp must hold a JSON object$/,
      );
    },
  );
});

describe('parseCartCopy', () => {
  it('accepts the copy as text values', () => {
    expect(parseCartCopy(JSON.stringify({ emptyLine1: 'Vacío.' }))).toEqual({
      emptyLine1: 'Vacío.',
    });
  });

  it('refuses a value that is not text', () => {
    expect(() => parseCartCopy('{"emptyLine1": 1}')).toThrow(
      /^data-cart-copy: "emptyLine1" must be a string$/,
    );
  });

  it('refuses an array', () => {
    expect(() => parseCartCopy('["Vacío."]')).toThrow(
      /^data-cart-copy must hold a JSON object$/,
    );
  });
});
