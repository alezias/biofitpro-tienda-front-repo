import { describe, expect, it } from 'vitest';
import type { AnalyticsEvent, EventName, ItemsData } from './events';
import { GA4_EVENTS, ga4Adapter, ga4Params } from './ga4';
import { fakePage } from './test/fake-page';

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

const GA4_ITEMS = [
  {
    item_id: 'BFP-001',
    item_name: 'Proteína',
    item_variant: 'Vainilla',
    price: 10,
    quantity: 2,
  },
  { item_id: 'BFP-002', item_name: 'Creatina', price: 5.5, quantity: 1 },
];

/** What the data layer holds, with each queued `arguments` object read as a list. */
function commands(global: Record<string, unknown>): unknown[][] {
  return (global.dataLayer as ArrayLike<unknown>[]).map((c) => Array.from(c));
}

describe('GA4_EVENTS', () => {
  it.each<[EventName, string]>([
    ['page_view', 'page_view'],
    ['view_item', 'view_item'],
    ['add_to_cart', 'add_to_cart'],
    ['search', 'search'],
    ['order_sent', 'generate_lead'],
  ])('maps %s to %s', (name, ga4Name) => {
    expect(GA4_EVENTS[name]).toBe(ga4Name);
  });

  it('has one entry per event and nothing else', () => {
    expect(Object.keys(GA4_EVENTS).sort()).toEqual([
      'add_to_cart',
      'order_sent',
      'page_view',
      'search',
      'view_item',
    ]);
  });
});

describe('ga4Params', () => {
  it.each(['view_item', 'add_to_cart', 'order_sent'] as const)(
    'gives %s its value, currency and items in GA4 names',
    (name) => {
      expect(ga4Params({ name, data: ITEMS } as AnalyticsEvent)).toEqual({
        currency: 'USD',
        value: 25.5,
        items: GA4_ITEMS,
      });
    },
  );

  it('gives a search its term', () => {
    expect(ga4Params({ name: 'search', data: { query: 'proteína' } })).toEqual({
      search_term: 'proteína',
    });
  });

  it('gives a page view its title', () => {
    expect(
      ga4Params({ name: 'page_view', data: { path: '/', title: 'Inicio' } }),
    ).toEqual({ page_location: '', page_title: 'Inicio' });
  });
});

describe('ga4Adapter', () => {
  it('loads nothing until load()', () => {
    const page = fakePage();
    ga4Adapter('G-ABC123XYZ9', page);
    expect(page.scripts).toEqual([]);
    expect(page.global.dataLayer).toBeUndefined();
  });

  it('loads gtag.js for its ID and configures it without the automatic page view', () => {
    const page = fakePage();
    ga4Adapter('G-ABC123XYZ9', page).load(false);
    expect(page.scripts).toEqual([
      'https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ9',
    ]);
    const [js, config] = commands(page.global);
    expect(js?.[0]).toBe('js');
    expect(js?.[1]).toBeInstanceOf(Date);
    expect(config).toEqual([
      'config',
      'G-ABC123XYZ9',
      { send_page_view: false },
    ]);
    expect(commands(page.global)).toHaveLength(2);
  });

  it('starts with every consent denied when asked to', () => {
    const page = fakePage();
    ga4Adapter('G-ABC123XYZ9', page).load(true);
    expect(commands(page.global)[0]).toEqual([
      'consent',
      'default',
      {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied',
      },
    ]);
    expect(commands(page.global)).toHaveLength(3);
  });

  it('queues commands as Arguments objects, which is what gtag.js reads', () => {
    const page = fakePage();
    ga4Adapter('G-ABC123XYZ9', page).load(false);
    const first = (page.global.dataLayer as unknown[])[0];
    expect(Object.prototype.toString.call(first)).toBe('[object Arguments]');
  });

  it('reuses the data layer of the page', () => {
    const page = fakePage();
    const layer: unknown[] = ['existing'];
    page.global.dataLayer = layer;
    ga4Adapter('G-ABC123XYZ9', page).load(false);
    expect(page.global.dataLayer).toBe(layer);
    expect(layer[0]).toBe('existing');
    expect(layer).toHaveLength(3);
  });

  it("sends a product event under GA4's name with GA4's parameters", () => {
    const page = fakePage();
    const adapter = ga4Adapter('G-ABC123XYZ9', page);
    adapter.load(false);
    adapter.send({ name: 'order_sent', data: ITEMS });
    expect(commands(page.global).at(-1)).toEqual([
      'event',
      'generate_lead',
      { currency: 'USD', value: 25.5, items: GA4_ITEMS },
    ]);
  });

  it('sends the page view with the address of the page without its query', () => {
    const page = fakePage('/tienda/');
    const adapter = ga4Adapter('G-ABC123XYZ9', page);
    adapter.load(false);
    adapter.send({
      name: 'page_view',
      data: { path: '/tienda/', title: 'Tienda' },
    });
    expect(commands(page.global).at(-1)).toEqual([
      'event',
      'page_view',
      { page_location: 'https://tienda.example/tienda/', page_title: 'Tienda' },
    ]);
  });

  it('updates its consent', () => {
    const page = fakePage();
    const adapter = ga4Adapter('G-ABC123XYZ9', page);
    adapter.load(true);
    adapter.setConsent(true);
    adapter.setConsent(false);
    const [grant, deny] = commands(page.global).slice(-2);
    expect(grant).toEqual([
      'consent',
      'update',
      {
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
        analytics_storage: 'granted',
      },
    ]);
    expect(deny?.[2]).toEqual({
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
    });
  });

  it('encodes the ID in the script address', () => {
    const page = fakePage();
    ga4Adapter('G-A&B', page).load(false);
    expect(page.scripts[0]).toBe(
      'https://www.googletagmanager.com/gtag/js?id=G-A%26B',
    );
  });
});
