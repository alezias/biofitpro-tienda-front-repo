import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkoutProviderName, commerceProviderName } from '../commerce/env';
import { catalogSchemas } from '../commerce/schema';
import { HOSTED_CHECKOUTS } from '../ui/hosted-checkouts';
import { checkoutUrl } from './checkout';
import { shopifySource } from './source';

afterEach(() => vi.unstubAllEnvs());

const env = (commerce: string, checkout: string) => {
  vi.stubEnv('COMMERCE_PROVIDER', commerce);
  vi.stubEnv('CHECKOUT_PROVIDER', checkout);
};

describe('shopifySource', () => {
  it('is picked by COMMERCE_PROVIDER, with its checkout by default', () => {
    env('shopify', '');
    expect(commerceProviderName()).toBe('shopify');
    expect(checkoutProviderName()).toBe('shopify');
    env('shopify', 'shopify');
    expect(checkoutProviderName()).toBe('shopify');
  });

  it('keeps its checkout from any other catalog', () => {
    env('content', 'shopify');
    expect(() => checkoutProviderName()).toThrow(
      'CHECKOUT_PROVIDER=shopify needs COMMERCE_PROVIDER=shopify: Shopify checkout only knows Shopify variant ids.',
    );
  });

  it('is named in the message for an unknown checkout', () => {
    env('', 'paypal');
    expect(() => checkoutProviderName()).toThrow(
      'Unknown CHECKOUT_PROVIDER "paypal": use shopify, whatsapp or none.',
    );
  });

  it('has its checkout registered for the browser', async () => {
    const load = HOSTED_CHECKOUTS.get(shopifySource.checkout?.name ?? '');
    await expect(load?.()).resolves.toBe(checkoutUrl);
  });

  it('loads both collections from Shopify', () => {
    expect(shopifySource.loader('products').name).toBe('shopify-products');
    expect(shopifySource.loader('categories').name).toBe('shopify-categories');
  });

  it('asks for the price and the HTML description, and takes addresses and handles', () => {
    const { product } = catalogSchemas(
      shopifySource.schema(() => {
        throw new Error('no local image');
      }),
    );
    const data = product.parse({
      title: 'Mug',
      sku: 'S1',
      images: [{ src: 'https://cdn/x.jpg' }],
      variants: [
        {
          id: 'v1',
          sku: 'S1',
          title: 'Big',
          price: { amount: 1, currency: 'USD' },
        },
      ],
      categories: ['kitchen'],
      price: { amount: 1, currency: 'USD' },
      descriptionHtml: '<p>A mug</p>',
    });
    expect([data.price, data.descriptionHtml]).toEqual([
      { amount: 1, currency: 'USD' },
      '<p>A mug</p>',
    ]);
  });
});
