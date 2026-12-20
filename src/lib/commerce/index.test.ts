import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('astro:content', () => ({ getCollection: vi.fn(), getEntry: vi.fn() }));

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

  it('reports checkout none when it is set', async () => {
    const m = await load({ CHECKOUT_PROVIDER: 'none' });
    expect(m.checkoutProvider).toBe('none');
  });

  it('reports the shopify provider and checkout when they are set', async () => {
    const m = await load({
      COMMERCE_PROVIDER: 'shopify',
      CHECKOUT_PROVIDER: 'shopify',
    });
    expect(m.providerName).toBe('shopify');
    expect(m.checkoutProvider).toBe('shopify');
  });

  it('has no checkout URL: checkout runs in the browser', async () => {
    const m = await load({});
    expect(Object.keys(m.commerce).sort()).toEqual([
      'getCollection',
      'getProduct',
      'listCollections',
      'listProducts',
    ]);
  });
});
