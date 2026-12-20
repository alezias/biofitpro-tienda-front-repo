/**
 * TikTok Pixel (ttq). Our events map to its standard events. TikTok has no event named Lead (Lead is
 * only the campaign objective an event serves); the standard event for a visitor who gets in touch
 * with the store is Contact, so an order opened in WhatsApp is a Contact. A page view is
 * `ttq.page()`, not `ttq.track`.
 */
import { type Adapter, addScript, type Page } from './adapter';
import type { AnalyticsEvent, EventName } from './events';

export const TIKTOK_EVENTS: Readonly<Record<EventName, string>> = {
  page_view: 'page',
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  search: 'Search',
  order_sent: 'Contact',
};

interface Ttq extends Array<unknown> {
  [method: string]: unknown;
  load: (id: string) => void;
}
type TtqWindow = Window & { TiktokAnalyticsObject?: string; ttq?: Ttq };

/** The methods of TikTok's own loader snippet: each one queues its call until the pixel script has loaded. */
const TTQ_METHODS = [
  'page',
  'track',
  'identify',
  'instances',
  'debug',
  'on',
  'off',
  'once',
  'ready',
  'alias',
  'group',
  'enableCookie',
  'disableCookie',
  'holdConsent',
  'revokeConsent',
  'grantConsent',
] as const;

const TTQ_SCRIPT = 'https://analytics.tiktok.com/i18n/pixel/events.js';

/** The parameters of an event, in TikTok's names. */
export function tiktokParams(event: AnalyticsEvent): Record<string, unknown> {
  switch (event.name) {
    case 'page_view':
      return {};
    case 'search':
      return { query: event.data.query };
    default:
      return {
        content_type: 'product',
        contents: event.data.items.map((item) => ({
          content_id: item.id,
          content_name: item.name,
          quantity: item.quantity,
          price: item.price,
        })),
        value: event.data.value,
        currency: event.data.currency,
      };
  }
}

export function tiktokAdapter(id: string, { win, doc }: Page): Adapter {
  const w = win as TtqWindow;
  const ttq = (): Ttq => {
    if (w.ttq === undefined) {
      const stub = [] as unknown as Ttq;
      const defer = (target: Record<string, unknown>, method: string): void => {
        target[method] = (...args: unknown[]) => {
          (target as unknown as unknown[]).push([method, ...args]);
        };
      };
      for (const method of TTQ_METHODS) defer(stub, method);
      stub.load = (pixelId) => {
        // The pixel script reads these to find what to start and when it was asked.
        const state = stub as unknown as Record<
          string,
          Record<string, unknown>
        >;
        state._i = { ...state._i, [pixelId]: [] };
        state._t = { ...state._t, [pixelId]: Date.now() };
        state._o = { ...state._o, [pixelId]: {} };
        addScript(
          doc,
          `${TTQ_SCRIPT}?sdkid=${encodeURIComponent(pixelId)}&lib=ttq`,
        );
      };
      w.TiktokAnalyticsObject = 'ttq';
      w.ttq = stub;
    }
    return w.ttq;
  };
  const call = (method: string, ...args: unknown[]): void => {
    (ttq()[method] as (...a: unknown[]) => void)(...args);
  };
  return {
    load(consentDenied) {
      if (consentDenied) call('holdConsent');
      ttq().load(id);
    },
    send(event) {
      if (event.name === 'page_view') call('page');
      else call('track', TIKTOK_EVENTS[event.name], tiktokParams(event));
    },
    setConsent(granted) {
      call(granted ? 'grantConsent' : 'revokeConsent');
    },
  };
}
