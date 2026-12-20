/** Meta Pixel (fbq). Our events map to its standard events; an order opened in WhatsApp is a Lead. */
import { type Adapter, addScript, type Page } from './adapter';
import type { AnalyticsEvent, EventName } from './events';

export const META_EVENTS: Readonly<Record<EventName, string>> = {
  page_view: 'PageView',
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  search: 'Search',
  order_sent: 'Lead',
};

interface Fbq {
  (...args: unknown[]): void;
  queue: unknown[];
  /** Set by fbevents.js when it loads: from then on calls go to it instead of the queue. */
  callMethod?: (...args: unknown[]) => void;
  loaded: boolean;
  version: string;
  push: unknown;
}
type FbqWindow = Window & { fbq?: Fbq; _fbq?: Fbq };

/** The parameters of an event, in Meta's names. */
export function metaParams(event: AnalyticsEvent): Record<string, unknown> {
  switch (event.name) {
    case 'page_view':
      return {};
    case 'search':
      return { search_string: event.data.query };
    default:
      return {
        content_type: 'product',
        content_ids: event.data.items.map((item) => item.id),
        contents: event.data.items.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          item_price: item.price,
        })),
        num_items: event.data.items.reduce((n, item) => n + item.quantity, 0),
        value: event.data.value,
        currency: event.data.currency,
      };
  }
}

export function metaAdapter(id: string, { win, doc }: Page): Adapter {
  const w = win as FbqWindow;
  const fbq = (): Fbq => {
    if (w.fbq === undefined) {
      const queue: unknown[] = [];
      const stub = ((...args: unknown[]) => {
        if (stub.callMethod) stub.callMethod(...args);
        else queue.push(args);
      }) as Fbq;
      stub.queue = queue;
      stub.loaded = true;
      stub.version = '2.0';
      stub.push = stub;
      w.fbq = stub;
      w._fbq = stub;
    }
    return w.fbq;
  };
  return {
    load(consentDenied) {
      const call = fbq();
      if (consentDenied) call('consent', 'revoke');
      call('init', id);
      addScript(doc, 'https://connect.facebook.net/en_US/fbevents.js');
    },
    send(event) {
      const params = metaParams(event);
      fbq()('track', META_EVENTS[event.name], params);
    },
    setConsent(granted) {
      fbq()('consent', granted ? 'grant' : 'revoke');
    },
  };
}
