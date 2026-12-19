import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getEntry = vi.fn();
vi.mock('astro:content', () => ({ getCollection: vi.fn(), getEntry }));
const shopifyCheckoutUrl = vi.fn(async () => 'https://shopify/pay');
vi.mock('./shopify', () => ({ shopifyCheckoutUrl }));

/** The WhatsApp settings file, as the collection returns it. */
const whatsappEntry = () => ({
  data: {
    kind: 'whatsapp',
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
  },
});

beforeEach(() => getEntry.mockResolvedValue(whatsappEntry()));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  getEntry.mockReset();
});

async function load(env: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv('COMMERCE_PROVIDER', env.COMMERCE_PROVIDER ?? '');
  vi.stubEnv('CHECKOUT_PROVIDER', env.CHECKOUT_PROVIDER ?? '');
  return import('./index');
}

describe('commerce provider', () => {
  it('exposes the content provider with WhatsApp checkout by default', async () => {
    const m = await load({});
    expect(m.providerName).toBe('content');
    expect(m.checkoutProvider).toBe('whatsapp');
  });

  it('with checkout none, sends the cart nowhere', async () => {
    const m = await load({ CHECKOUT_PROVIDER: 'none' });
    expect(m.checkoutProvider).toBe('none');
    expect(await m.commerce.checkoutUrl([])).toBe('/connect-a-backend');
  });

  it('whatsapp checkout opens a chat with the store number', async () => {
    const m = await load({ CHECKOUT_PROVIDER: 'whatsapp' });
    const url = await m.commerce.checkoutUrl([]);
    expect(url.split('?text=')[0]).toBe('https://wa.me/593986424406');
    expect(decodeURIComponent(url.split('?text=')[1] as string)).toBe(
      [
        '¡Hola BioFitPro! Quiero hacer este pedido:',
        '',
        'Total: $0.00',
        '¡Gracias!',
      ].join('\n'),
    );
  });

  it('reads the WhatsApp settings when the link is made, not at import', async () => {
    const m = await load({ CHECKOUT_PROVIDER: 'whatsapp' });
    expect(getEntry).not.toHaveBeenCalled();
    await m.commerce.checkoutUrl([]);
    expect(getEntry).toHaveBeenCalledWith('settings', 'whatsapp');
  });

  it('shopify checkout goes to Shopify', async () => {
    const m = await load({
      COMMERCE_PROVIDER: 'shopify',
      CHECKOUT_PROVIDER: 'shopify',
    });
    expect(await m.commerce.checkoutUrl([])).toBe('https://shopify/pay');
  });
});
