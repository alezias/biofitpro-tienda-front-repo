import { describe, expect, it } from 'vitest';
import {
  cartConfigSource,
  parseCartSettings,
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
  freeShippingThreshold: 30,
  orderPrefix: 'BF',
});

const cartCopy = () => ({
  emptyLine1: 'Tu carrito está vacío.',
  emptyLine2: 'Envío gratis desde {threshold}.',
});

const cartSwitches = () => ({ showSubtotal: false, showPaymentNote: true });

const layoutData = () => ({
  whatsapp: JSON.stringify(whatsappBrowser()),
  cartCopy: JSON.stringify({ ...cartCopy(), ...cartSwitches() }),
});

describe('readCartConfig', () => {
  it('reads what the layout writes into the body', () => {
    expect(readCartConfig(layoutData())).toEqual({
      whatsapp: whatsappBrowser(),
      copy: cartCopy(),
      switches: cartSwitches(),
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

  it.each([
    ['both', { showSubtotal: true, showPaymentNote: false }],
    ['only the subtotal', { showSubtotal: true, showPaymentNote: true }],
    ['only the payment note', { showSubtotal: false, showPaymentNote: false }],
  ])(
    'reads the switches with %s turned against the defaults',
    (_name, switches) => {
      const config = readCartConfig({
        whatsapp: JSON.stringify(whatsappBrowser()),
        cartCopy: JSON.stringify({ ...cartCopy(), ...switches }),
      });
      expect(config.switches).toEqual(switches);
      expect(config.copy).toEqual(cartCopy());
    },
  );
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

  it('takes a null threshold as no free shipping, and refuses text', () => {
    const text = (freeShippingThreshold: unknown) =>
      JSON.stringify({ ...whatsappBrowser(), freeShippingThreshold });
    expect(parseWhatsAppSettings(text(null)).freeShippingThreshold).toBeNull();
    expect(() => parseWhatsAppSettings(text('30'))).toThrow(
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

describe('parseCartSettings', () => {
  const text = (value: object) =>
    JSON.stringify({ ...cartSwitches(), ...value });

  it('accepts the copy as text values and the two switches as yes/no values', () => {
    expect(parseCartSettings(text({ emptyLine1: 'Vacío.' }))).toEqual({
      copy: { emptyLine1: 'Vacío.' },
      switches: { showSubtotal: false, showPaymentNote: true },
    });
  });

  it('keeps the switches out of the copy', () => {
    const { copy } = parseCartSettings(text({}));
    expect(copy).toEqual({});
  });

  it.each([
    [{ showSubtotal: true, showPaymentNote: false }],
    [{ showSubtotal: false, showPaymentNote: true }],
    [{ showSubtotal: true, showPaymentNote: true }],
    [{ showSubtotal: false, showPaymentNote: false }],
  ])('reads each switch for its own key: %j', (switches) => {
    expect(parseCartSettings(JSON.stringify(switches)).switches).toEqual(
      switches,
    );
  });

  it.each(['showSubtotal', 'showPaymentNote'])(
    'refuses %s when it is missing, text or a number',
    (key) => {
      const message = new RegExp(
        `^data-cart-copy: "${key}" must be true or false$`,
      );
      const without = { ...cartSwitches(), [key]: undefined };
      expect(() => parseCartSettings(JSON.stringify(without))).toThrow(message);
      for (const value of ['true', 1, null]) {
        expect(() =>
          parseCartSettings(
            JSON.stringify({ ...cartSwitches(), [key]: value }),
          ),
        ).toThrow(message);
      }
    },
  );

  it('refuses a copy value that is not text, a yes/no included', () => {
    expect(() => parseCartSettings(text({ emptyLine1: 1 }))).toThrow(
      /^data-cart-copy: "emptyLine1" must be a string$/,
    );
    expect(() => parseCartSettings(text({ emptyLine1: true }))).toThrow(
      /^data-cart-copy: "emptyLine1" must be a string$/,
    );
  });

  it('refuses an array', () => {
    expect(() => parseCartSettings('["Vacío."]')).toThrow(
      /^data-cart-copy must hold a JSON object$/,
    );
  });

  it('keeps a key that is named like an Object member as copy', () => {
    const parsed = parseCartSettings(text({ constructor: 'a', toString: 'b' }));
    expect(parsed.copy).toEqual({ constructor: 'a', toString: 'b' });
  });
});

describe('cartConfigSource', () => {
  const doc = (preview: object | null): Document =>
    ({
      body: { dataset: { checkout: 'whatsapp' } },
      getElementById: (id: string) =>
        id === 'cart-preview-data' ? preview : null,
    }) as unknown as Document;

  it('reads <body>, with no marks, outside the preview', () => {
    expect(cartConfigSource(doc(null))).toEqual({
      data: { checkout: 'whatsapp' },
      marks: false,
    });
  });

  it("reads the preview's element, with marks, where the page has one", () => {
    const dataset = { cartCopy: '{}' };
    expect(cartConfigSource(doc({ dataset }))).toEqual({
      data: dataset,
      marks: true,
    });
  });
});
