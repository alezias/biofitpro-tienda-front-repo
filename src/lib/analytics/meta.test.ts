import { describe, expect, it } from 'vitest';
import type { AnalyticsEvent, EventName, ItemsData } from './events';
import { META_EVENTS, metaAdapter, metaParams } from './meta';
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

const PARAMS = {
  content_type: 'product',
  content_ids: ['BFP-001', 'BFP-002'],
  contents: [
    { id: 'BFP-001', quantity: 2, item_price: 10 },
    { id: 'BFP-002', quantity: 1, item_price: 5.5 },
  ],
  num_items: 3,
  value: 25.5,
  currency: 'USD',
};

/** The calls made to fbq, each as a list. */
function calls(global: Record<string, unknown>): unknown[][] {
  return (global.fbq as unknown as { queue: unknown[][] }).queue;
}

describe('META_EVENTS', () => {
  it.each<[EventName, string]>([
    ['page_view', 'PageView'],
    ['view_item', 'ViewContent'],
    ['add_to_cart', 'AddToCart'],
    ['search', 'Search'],
    ['order_sent', 'Lead'],
  ])('maps %s to %s', (name, metaName) => {
    expect(META_EVENTS[name]).toBe(metaName);
  });

  it('has one entry per event and nothing else', () => {
    expect(Object.keys(META_EVENTS)).toHaveLength(5);
  });
});

describe('metaParams', () => {
  it.each(['view_item', 'add_to_cart', 'order_sent'] as const)(
    'gives %s its products, count, value and currency',
    (name) => {
      expect(metaParams({ name, data: ITEMS } as AnalyticsEvent)).toEqual(
        PARAMS,
      );
    },
  );

  it('gives a search its text', () => {
    expect(metaParams({ name: 'search', data: { query: 'creatina' } })).toEqual(
      {
        search_string: 'creatina',
      },
    );
  });

  it('gives a page view nothing', () => {
    expect(
      metaParams({ name: 'page_view', data: { path: '/', title: 'x' } }),
    ).toEqual({});
  });
});

describe('metaAdapter', () => {
  it('loads nothing until load()', () => {
    const page = fakePage();
    metaAdapter('123456789012345', page);
    expect(page.scripts).toEqual([]);
    expect(page.global.fbq).toBeUndefined();
  });

  it('loads fbevents.js and starts the pixel with its ID, sending no event', () => {
    const page = fakePage();
    metaAdapter('123456789012345', page).load(false);
    expect(page.scripts).toEqual([
      'https://connect.facebook.net/en_US/fbevents.js',
    ]);
    expect(calls(page.global)).toEqual([['init', '123456789012345']]);
  });

  it('revokes consent before starting when asked to', () => {
    const page = fakePage();
    metaAdapter('123456789012345', page).load(true);
    expect(calls(page.global)).toEqual([
      ['consent', 'revoke'],
      ['init', '123456789012345'],
    ]);
  });

  it('presents the stub fbevents.js expects', () => {
    const page = fakePage();
    metaAdapter('123456789012345', page).load(false);
    const fbq = page.global.fbq as unknown as Record<string, unknown>;
    expect(fbq.loaded).toBe(true);
    expect(fbq.version).toBe('2.0');
    expect(fbq.push).toBe(fbq);
    expect(page.global._fbq).toBe(fbq);
  });

  it('hands calls to fbevents.js once it has installed its own method', () => {
    const page = fakePage();
    const adapter = metaAdapter('123456789012345', page);
    adapter.load(false);
    const fbq = page.global.fbq as unknown as {
      queue: unknown[][];
      callMethod?: (...args: unknown[]) => void;
    };
    const handed: unknown[][] = [];
    fbq.callMethod = function (this: unknown, ...args: unknown[]) {
      expect(this).toBe(fbq);
      handed.push(args);
    };
    fbq.queue.length = 0;
    adapter.send({ name: 'add_to_cart', data: ITEMS });
    adapter.setConsent(false);
    expect(handed).toEqual([
      ['track', 'AddToCart', PARAMS],
      ['consent', 'revoke'],
    ]);
    expect(fbq.queue).toEqual([]);
  });

  it('calls the method of fbevents.js with the stub as `this`, as the real one reads its state from it', () => {
    const page = fakePage();
    const adapter = metaAdapter('123456789012345', page);
    adapter.load(false);
    const fbq = page.global.fbq as unknown as {
      callMethod?: (...args: unknown[]) => void;
    };
    const receivers: unknown[] = [];
    fbq.callMethod = function (this: unknown) {
      receivers.push(this);
    };
    adapter.send({ name: 'page_view', data: { path: '/', title: 'Inicio' } });
    adapter.setConsent(true);
    // Calls made through the stub itself, as fbevents.js's own queue replay does.
    (fbq as unknown as (...args: unknown[]) => void)('track', 'Search', {});
    expect(receivers).toHaveLength(3);
    for (const receiver of receivers) expect(receiver).toBe(fbq);
  });

  it('keeps the fbq of the page when it already has one', () => {
    const page = fakePage();
    const existing = Object.assign(() => undefined, { queue: [] });
    page.global.fbq = existing;
    metaAdapter('123456789012345', page).load(false);
    expect(page.global.fbq).toBe(existing);
  });

  it('sends a product event as a standard event with its parameters', () => {
    const page = fakePage();
    const adapter = metaAdapter('123456789012345', page);
    adapter.load(false);
    adapter.send({ name: 'order_sent', data: ITEMS });
    expect(calls(page.global).at(-1)).toEqual(['track', 'Lead', PARAMS]);
  });

  it('sends the page view as PageView', () => {
    const page = fakePage();
    const adapter = metaAdapter('123456789012345', page);
    adapter.load(false);
    adapter.send({ name: 'page_view', data: { path: '/', title: 'Inicio' } });
    expect(calls(page.global).at(-1)).toEqual(['track', 'PageView', {}]);
  });

  it('grants and revokes consent', () => {
    const page = fakePage();
    const adapter = metaAdapter('123456789012345', page);
    adapter.load(true);
    adapter.setConsent(true);
    adapter.setConsent(false);
    expect(calls(page.global).slice(-2)).toEqual([
      ['consent', 'grant'],
      ['consent', 'revoke'],
    ]);
  });
});
