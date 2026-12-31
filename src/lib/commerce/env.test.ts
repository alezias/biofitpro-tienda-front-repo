import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkoutProviderName, commerceProviderName } from './env';

// Made-up sources, so these tests hold whatever is registered.
vi.mock('./sources', () => {
  const sources = [
    { name: 'remote', checkout: { name: 'hosted', reason: 'Its own ids.' } },
    { name: 'plain' },
  ];
  return {
    REMOTE_SOURCES: sources,
    remoteSource: (name: string) => sources.find((s) => s.name === name),
  };
});

afterEach(() => vi.unstubAllEnvs());

const env = (vars: Record<string, string>) => {
  for (const key of ['COMMERCE_PROVIDER', 'CHECKOUT_PROVIDER'])
    vi.stubEnv(key, vars[key] ?? '');
};

describe('commerceProviderName', () => {
  it('defaults to content', () => {
    env({});
    expect(commerceProviderName()).toBe('content');
  });

  it('reads a registered source, and treats anything else (the old "mock") as content', () => {
    env({ COMMERCE_PROVIDER: 'remote' });
    expect(commerceProviderName()).toBe('remote');
    env({ COMMERCE_PROVIDER: 'mock' });
    expect(commerceProviderName()).toBe('content');
  });
});

describe('checkoutProviderName', () => {
  it('accepts whatsapp and none', () => {
    env({ CHECKOUT_PROVIDER: 'whatsapp' });
    expect(checkoutProviderName()).toBe('whatsapp');
    env({ CHECKOUT_PROVIDER: 'none', COMMERCE_PROVIDER: 'remote' });
    expect(checkoutProviderName()).toBe('none');
  });

  it("accepts a source's checkout only with its catalog", () => {
    env({ CHECKOUT_PROVIDER: 'hosted', COMMERCE_PROVIDER: 'remote' });
    expect(checkoutProviderName()).toBe('hosted');
    env({ CHECKOUT_PROVIDER: 'hosted' });
    expect(() => checkoutProviderName()).toThrow(
      'CHECKOUT_PROVIDER=hosted needs COMMERCE_PROVIDER=remote: Its own ids.',
    );
    env({ CHECKOUT_PROVIDER: 'hosted', COMMERCE_PROVIDER: 'plain' });
    expect(() => checkoutProviderName()).toThrow(/needs COMMERCE_PROVIDER/);
  });

  it('rejects an unknown value', () => {
    env({ CHECKOUT_PROVIDER: 'paypal' });
    expect(() => checkoutProviderName()).toThrow(
      'Unknown CHECKOUT_PROVIDER "paypal": use hosted, whatsapp or none.',
    );
  });

  it("when unset: the source's own checkout, whatsapp otherwise", () => {
    env({ COMMERCE_PROVIDER: 'remote' });
    expect(checkoutProviderName()).toBe('hosted');
    env({ COMMERCE_PROVIDER: 'plain' });
    expect(checkoutProviderName()).toBe('whatsapp');
    env({});
    expect(checkoutProviderName()).toBe('whatsapp');
  });

  it('keeps none selectable with the content catalog', () => {
    env({ COMMERCE_PROVIDER: 'content', CHECKOUT_PROVIDER: 'none' });
    expect(checkoutProviderName()).toBe('none');
  });
});
