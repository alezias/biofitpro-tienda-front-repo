import { afterEach, describe, expect, it, vi } from 'vitest';
import { shopifyBrowserEnv, shopifyEnv } from './env';

afterEach(() => vi.unstubAllEnvs());

const env = (vars: Record<string, string>) => {
  for (const key of [
    'PUBLIC_SHOPIFY_DOMAIN',
    'PUBLIC_SHOPIFY_STOREFRONT_TOKEN',
    'SHOPIFY_STOREFRONT_ENDPOINT',
  ])
    vi.stubEnv(key, vars[key] ?? '');
};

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

describe('shopifyBrowserEnv', () => {
  it('reads the public domain and token', () => {
    env({
      PUBLIC_SHOPIFY_DOMAIN: 'x.myshopify.com',
      PUBLIC_SHOPIFY_STOREFRONT_TOKEN: 'tok',
    });
    expect(shopifyBrowserEnv()).toEqual({
      domain: 'x.myshopify.com',
      token: 'tok',
    });
  });
});
