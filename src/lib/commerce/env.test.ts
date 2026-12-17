import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkoutProviderName, commerceProviderName, shopifyEnv } from './env';

afterEach(() => vi.unstubAllEnvs());

const env = (vars: Record<string, string>) => {
  for (const key of [
    'COMMERCE_PROVIDER',
    'CHECKOUT_PROVIDER',
    'PUBLIC_SHOPIFY_DOMAIN',
    'PUBLIC_SHOPIFY_STOREFRONT_TOKEN',
    'SHOPIFY_STOREFRONT_ENDPOINT',
  ])
    vi.stubEnv(key, vars[key] ?? '');
};

describe('commerceProviderName', () => {
  it('defaults to content', () => {
    env({});
    expect(commerceProviderName()).toBe('content');
  });

  it('reads shopify, and treats anything else (the old "mock") as content', () => {
    env({ COMMERCE_PROVIDER: 'shopify' });
    expect(commerceProviderName()).toBe('shopify');
    env({ COMMERCE_PROVIDER: 'mock' });
    expect(commerceProviderName()).toBe('content');
  });
});

describe('checkoutProviderName', () => {
  it('accepts whatsapp and none', () => {
    env({ CHECKOUT_PROVIDER: 'whatsapp' });
    expect(checkoutProviderName()).toBe('whatsapp');
    env({ CHECKOUT_PROVIDER: 'none' });
    expect(checkoutProviderName()).toBe('none');
  });

  it('accepts shopify only with the Shopify catalog', () => {
    env({ CHECKOUT_PROVIDER: 'shopify', COMMERCE_PROVIDER: 'shopify' });
    expect(checkoutProviderName()).toBe('shopify');
    env({ CHECKOUT_PROVIDER: 'shopify' });
    expect(() => checkoutProviderName()).toThrow(/needs COMMERCE_PROVIDER/);
  });

  it('rejects an unknown value', () => {
    env({ CHECKOUT_PROVIDER: 'paypal' });
    expect(() => checkoutProviderName()).toThrow(/Unknown CHECKOUT_PROVIDER/);
  });

  it('when unset: shopify with the Shopify catalog, whatsapp otherwise', () => {
    env({ COMMERCE_PROVIDER: 'shopify' });
    expect(checkoutProviderName()).toBe('shopify');
    env({});
    expect(checkoutProviderName()).toBe('whatsapp');
  });

  it('keeps none selectable with the content catalog', () => {
    env({ COMMERCE_PROVIDER: 'content', CHECKOUT_PROVIDER: 'none' });
    expect(checkoutProviderName()).toBe('none');
  });
});

describe('shopifyEnv', () => {
  it('reads the domain, token and endpoint override', () => {
    env({
      PUBLIC_SHOPIFY_DOMAIN: 'x.myshopify.com',
      PUBLIC_SHOPIFY_STOREFRONT_TOKEN: 'tok',
      SHOPIFY_STOREFRONT_ENDPOINT: 'http://127.0.0.1:1/graphql',
    });
    expect(shopifyEnv()).toEqual({
      domain: 'x.myshopify.com',
      token: 'tok',
      endpoint: 'http://127.0.0.1:1/graphql',
    });
  });

  it('is empty when nothing is set', () => {
    env({});
    expect(shopifyEnv()).toEqual({
      domain: '',
      token: '',
      endpoint: undefined,
    });
  });
});
