import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('astro:content', () => ({ getCollection: vi.fn(), getEntry: vi.fn() }));
const shopifyCheckoutUrl = vi.fn(async () => 'https://shopify/pay');
vi.mock('./shopify', () => ({ shopifyCheckoutUrl }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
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

  it('shopify checkout goes to Shopify', async () => {
    const m = await load({
      COMMERCE_PROVIDER: 'shopify',
      CHECKOUT_PROVIDER: 'shopify',
    });
    expect(await m.commerce.checkoutUrl([])).toBe('https://shopify/pay');
  });
});
