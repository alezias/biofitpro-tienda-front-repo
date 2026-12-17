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
  it('exposes the content provider and no checkout by default', async () => {
    const m = await load({});
    expect(m.providerName).toBe('content');
    expect(m.checkoutProvider).toBe('none');
    expect(await m.commerce.checkoutUrl([])).toBe('/connect-a-backend');
  });

  it('whatsapp checkout fails clearly while no phone is set', async () => {
    const m = await load({ CHECKOUT_PROVIDER: 'whatsapp' });
    await expect(m.commerce.checkoutUrl([])).rejects.toThrow(
      /WhatsApp|phone|number/i,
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
