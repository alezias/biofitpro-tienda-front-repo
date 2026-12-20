import { describe, expect, it } from 'vitest';
import { adaptersFor } from './adapters';
import { fakePage } from './test/fake-page';

describe('adaptersFor', () => {
  it('makes one adapter for each service that has an ID', () => {
    const page = fakePage();
    expect(adaptersFor({ consentRequired: false }, page)).toHaveLength(0);
    const all = adaptersFor(
      {
        ga4Id: 'G-ABC123XYZ9',
        metaPixelId: '123456789012345',
        tiktokPixelId: 'ABCDEFGHIJ1234567890',
        consentRequired: false,
      },
      page,
    );
    for (const adapter of all) adapter.load(false);
    expect(page.scripts).toEqual([
      'https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ9',
      'https://connect.facebook.net/en_US/fbevents.js',
      'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=ABCDEFGHIJ1234567890&lib=ttq',
    ]);
  });

  it.each([
    [{ ga4Id: 'G-ABC123XYZ9' }, 'googletagmanager.com'],
    [{ metaPixelId: '123456789012345' }, 'connect.facebook.net'],
    [{ tiktokPixelId: 'ABCDEFGHIJ1234567890' }, 'analytics.tiktok.com'],
  ])('loads only the service of %j', (ids, host) => {
    const page = fakePage();
    const adapters = adaptersFor({ ...ids, consentRequired: false }, page);
    expect(adapters).toHaveLength(1);
    adapters[0]?.load(false);
    expect(page.scripts).toHaveLength(1);
    expect(page.scripts[0]).toContain(host);
  });
});
