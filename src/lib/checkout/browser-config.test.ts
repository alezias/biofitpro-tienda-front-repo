import { describe, expect, it } from 'vitest';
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

/** The WhatsApp settings as the layout writes them into <body>: the file's values and the threshold. */
const whatsappBrowser = () => ({
  phone: '593986424406',
  header: '¡Hola BioFitPro! Quiero hacer este pedido:',
  orderRefTemplate: 'Pedido: {ref}',
  orderStatusTemplate:
    '¡Hola BioFitPro! Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.',
  orderStatusDetailHeading: 'Detalle del pedido:',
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
  freeShippingThreshold: 30,
});

const cartCopy = () => ({
  emptyLine1: 'Tu carrito está vacío.',
  emptyLine2: 'Envío gratis desde {threshold}.',
});

const layoutData = () => ({
  whatsapp: JSON.stringify(whatsappBrowser()),
  cartCopy: JSON.stringify(cartCopy()),
});

describe('readCartConfig', () => {
  it('reads what the layout writes into the body', () => {
    expect(readCartConfig(layoutData())).toEqual({
      whatsapp: whatsappBrowser(),
      copy: cartCopy(),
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
      readCartConfig({ whatsapp: JSON.stringify(whatsappBrowser()) }),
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
      ...whatsappBrowser(),
      freeShippingThreshold: undefined,
    });
    expect(() => parseWhatsAppSettings(text)).toThrow(
      /^data-whatsapp: "freeShippingThreshold" must be a number$/,
    );
  });

  it('requires the order reference template, which may be empty', () => {
    const { orderRefTemplate: _gone, ...without } = whatsappBrowser();
    expect(() => parseWhatsAppSettings(JSON.stringify(without))).toThrow(
      /^data-whatsapp: "orderRefTemplate" must be a string$/,
    );
    expect(
      parseWhatsAppSettings(
        JSON.stringify({ ...whatsappBrowser(), orderRefTemplate: '' }),
      ).orderRefTemplate,
    ).toBe('');
  });

  it('refuses a key of the wrong type', () => {
    const text = JSON.stringify({
      ...whatsappBrowser(),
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
