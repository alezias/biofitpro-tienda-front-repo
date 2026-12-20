import { describe, expect, it } from 'vitest';
import type { AnalyticsEvent, EventName, ItemsData } from './events';
import { fakePage } from './test/fake-page';
import { TIKTOK_EVENTS, tiktokAdapter, tiktokParams } from './tiktok';

const ITEMS: ItemsData = {
  items: [
    {
      id: 'BFP-001',
      name: 'Proteína',
      variant: 'Vainilla',
      price: 10,
      quantity: 2,
    },
    { id: 'BFP-002', name: 'Creatina', price: 5.5, quantity: 1 },
  ],
  value: 25.5,
  currency: 'USD',
};

const PARAMS = {
  content_type: 'product',
  contents: [
    { content_id: 'BFP-001', content_name: 'Proteína', quantity: 2, price: 10 },
    {
      content_id: 'BFP-002',
      content_name: 'Creatina',
      quantity: 1,
      price: 5.5,
    },
  ],
  value: 25.5,
  currency: 'USD',
};

/** The calls queued on ttq until the pixel script loads, each as [method, ...arguments]. */
function queued(global: Record<string, unknown>): unknown[][] {
  return [...(global.ttq as unknown as unknown[][])];
}

const ID = 'ABCDEFGHIJ1234567890';

describe('TIKTOK_EVENTS', () => {
  it.each<[EventName, string]>([
    ['page_view', 'page'],
    ['view_item', 'ViewContent'],
    ['add_to_cart', 'AddToCart'],
    ['search', 'Search'],
    ['order_sent', 'Contact'],
  ])('maps %s to %s', (name, tiktokName) => {
    expect(TIKTOK_EVENTS[name]).toBe(tiktokName);
  });

  it('has one entry per event and nothing else', () => {
    expect(Object.keys(TIKTOK_EVENTS)).toHaveLength(5);
  });
});

describe('tiktokParams', () => {
  it.each(['view_item', 'add_to_cart', 'order_sent'] as const)(
    'gives %s its contents, value and currency',
    (name) => {
      expect(tiktokParams({ name, data: ITEMS } as AnalyticsEvent)).toEqual(
        PARAMS,
      );
    },
  );

  it('gives a search its query', () => {
    expect(tiktokParams({ name: 'search', data: { query: 'omega' } })).toEqual({
      query: 'omega',
    });
  });

  it('gives a page view nothing', () => {
    expect(
      tiktokParams({ name: 'page_view', data: { path: '/', title: 'x' } }),
    ).toEqual({});
  });
});

describe('tiktokAdapter', () => {
  it('loads nothing until load()', () => {
    const page = fakePage();
    tiktokAdapter(ID, page);
    expect(page.scripts).toEqual([]);
    expect(page.global.ttq).toBeUndefined();
  });

  it('loads the pixel script for its ID and registers the pixel for it', () => {
    const page = fakePage();
    tiktokAdapter(ID, page).load(false);
    expect(page.scripts).toEqual([
      `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${ID}&lib=ttq`,
    ]);
    const ttq = page.global.ttq as unknown as Record<
      string,
      Record<string, unknown>
    >;
    expect(page.global.TiktokAnalyticsObject).toBe('ttq');
    expect(ttq._i).toEqual({ [ID]: [] });
    expect(ttq._o).toEqual({ [ID]: {} });
    expect(typeof ttq._t?.[ID]).toBe('number');
    expect(queued(page.global)).toEqual([]);
  });

  it('holds consent before loading when asked to', () => {
    const page = fakePage();
    tiktokAdapter(ID, page).load(true);
    expect(queued(page.global)).toEqual([['holdConsent']]);
  });

  it('sends the page view as ttq.page, not as an event', () => {
    const page = fakePage();
    const adapter = tiktokAdapter(ID, page);
    adapter.load(false);
    adapter.send({ name: 'page_view', data: { path: '/', title: 'Inicio' } });
    expect(queued(page.global)).toEqual([['page']]);
  });

  it('sends a product event as a standard event with its parameters', () => {
    const page = fakePage();
    const adapter = tiktokAdapter(ID, page);
    adapter.load(false);
    adapter.send({ name: 'order_sent', data: ITEMS });
    expect(queued(page.global)).toEqual([['track', 'Contact', PARAMS]]);
  });

  it('grants and revokes consent', () => {
    const page = fakePage();
    const adapter = tiktokAdapter(ID, page);
    adapter.load(true);
    adapter.setConsent(true);
    adapter.setConsent(false);
    expect(queued(page.global)).toEqual([
      ['holdConsent'],
      ['grantConsent'],
      ['revokeConsent'],
    ]);
  });

  it('keeps the ttq of the page when it already has one', () => {
    const page = fakePage();
    const existing = Object.assign([], {
      load: () => undefined,
      track: () => undefined,
    });
    page.global.ttq = existing;
    tiktokAdapter(ID, page).send({ name: 'search', data: { query: 'omega' } });
    expect(page.global.ttq).toBe(existing);
  });
});
