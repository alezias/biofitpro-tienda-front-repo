/** Google Analytics 4 through gtag.js. Our events keep GA4's recommended ecommerce names. */
import { type Adapter, addScript, type Page, pageUrl } from './adapter';
import type { AnalyticsEvent, EventName } from './events';

/** Our event name to the GA4 event name. An order opened in WhatsApp is a lead, as GA4 has no order-request event. */
export const GA4_EVENTS: Readonly<Record<EventName, string>> = {
  page_view: 'page_view',
  view_item: 'view_item',
  add_to_cart: 'add_to_cart',
  search: 'search',
  order_sent: 'generate_lead',
};

type Gtag = (...args: unknown[]) => void;
type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag };

const DENIED = {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
};

const GRANTED = {
  ad_storage: 'granted',
  ad_user_data: 'granted',
  ad_personalization: 'granted',
  analytics_storage: 'granted',
};

/** The parameters of an event, in GA4's names. */
export function ga4Params(event: AnalyticsEvent): Record<string, unknown> {
  switch (event.name) {
    case 'page_view':
      return { page_location: '', page_title: event.data.title };
    case 'search':
      return { search_term: event.data.query };
    default:
      return {
        currency: event.data.currency,
        value: event.data.value,
        items: event.data.items.map((item) => ({
          item_id: item.id,
          item_name: item.name,
          ...(item.variant === undefined ? {} : { item_variant: item.variant }),
          price: item.price,
          quantity: item.quantity,
        })),
      };
  }
}

export function ga4Adapter(id: string, { win, doc }: Page): Adapter {
  const w = win as GtagWindow;
  const gtag = (): Gtag => {
    if (w.gtag === undefined) {
      const layer: unknown[] = w.dataLayer ?? [];
      w.dataLayer = layer;
      // gtag.js reads queued commands as `arguments` objects, not as arrays.
      w.gtag = function gtagQueue() {
        // biome-ignore lint/complexity/noArguments: gtag.js only understands an Arguments object in the data layer
        layer.push(arguments);
      };
    }
    return w.gtag;
  };
  return {
    load(consentDenied) {
      const call = gtag();
      if (consentDenied) call('consent', 'default', DENIED);
      call('js', new Date());
      // The page view is sent by track(), once, so the automatic one is off.
      call('config', id, { send_page_view: false });
      addScript(
        doc,
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`,
      );
    },
    send(event) {
      const params = ga4Params(event);
      if (event.name === 'page_view') params.page_location = pageUrl(win);
      gtag()('event', GA4_EVENTS[event.name], params);
    },
    setConsent(granted) {
      gtag()('consent', 'update', granted ? GRANTED : DENIED);
    },
  };
}
