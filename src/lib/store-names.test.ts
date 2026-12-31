import { describe, expect, it } from 'vitest';
import {
  CART_KEY,
  DEMO_SITE_URL,
  LEGACY_ORDER_KEY,
  LIVE_SITE_URL,
  ORDERS_KEY,
  PROJECT_NAME,
  SAVED_DATA_KEYS,
  SITE_PLACEHOLDER_URL,
  THEME_KEY,
} from './store-names';

describe('saved-data keys', () => {
  it('keeps the four keys at the values visitors already have', () => {
    expect(CART_KEY).toBe('biofitpro-cart');
    expect(ORDERS_KEY).toBe('biofitpro-orders');
    expect(LEGACY_ORDER_KEY).toBe('biofitpro-last-order');
    expect(THEME_KEY).toBe('biofitpro-theme');
  });

  it('lists exactly the four keys', () => {
    expect(SAVED_DATA_KEYS).toEqual([
      'biofitpro-cart',
      'biofitpro-orders',
      'biofitpro-last-order',
      'biofitpro-theme',
    ]);
  });
});

describe('site addresses and project name', () => {
  it('keeps the addresses and the name the site is built with', () => {
    expect(SITE_PLACEHOLDER_URL).toBe('https://biofitpro-store.pages.dev');
    expect(LIVE_SITE_URL).toBe('https://biofitproec.zirqi.com');
    expect(DEMO_SITE_URL).toBe('https://madrugal.zirqi.com');
    expect(PROJECT_NAME).toBe('biofitpro-store');
  });
});
