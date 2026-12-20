/**
 * The events the store measures, and what each carries. Call sites send one of these through
 * track(); each adapter turns it into the names of its own service. No event holds personal data:
 * no phone, name, address, contact-form text or number typed in an offers form.
 */

/** Every price and value is in dollars. */
export const CURRENCY = 'USD';

/** One product line of an event. `id` is the SKU, `variant` the flavor or option, `price` one unit in dollars. */
export interface AnalyticsItem {
  id: string;
  name: string;
  variant?: string;
  price: number;
  quantity: number;
}

/** What a product event holds: the lines and their total in dollars. */
export interface ItemsData {
  items: AnalyticsItem[];
  value: number;
  currency: typeof CURRENCY;
}

export interface EventMap {
  /** A page was opened. The path has no query string, since a search address holds what was typed. */
  page_view: { path: string; title: string };
  /** The product page was opened. */
  view_item: ItemsData;
  /** A line was added to the cart, from a card or from the product page. */
  add_to_cart: ItemsData;
  /** A search settled on a text the shop can search, unless the text looks personal (see `looksPersonal`). */
  search: { query: string };
  /** The WhatsApp order was opened from a real placement (not from a reopen of a saved order). */
  order_sent: ItemsData;
}

export type EventName = keyof EventMap;

/** An event with its data, as an adapter gets it. A union, so a switch on `name` narrows `data`. */
export type AnalyticsEvent = {
  [N in EventName]: { name: N; data: EventMap[N] };
}[EventName];
