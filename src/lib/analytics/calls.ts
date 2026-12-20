/**
 * The two events that are sent from page scripts, behind functions a unit test can call: the page
 * view of the layout and the order of the cart drawer. Each takes the sender, so a test can watch
 * what is sent; the default is the page's own `track`.
 */
import type { CartLine } from '../commerce/types';
import { track } from './index';
import { itemsData } from './items';

type Send = typeof track;

/** Reports that this page was opened. The path has no query string: a search address holds what was typed. */
export function trackPageView(
  where: Pick<Location, 'pathname'> = location,
  doc: Pick<Document, 'title'> = document,
  send: Send = track,
): void {
  send('page_view', { path: where.pathname, title: doc.title });
}

/** Reports an order opened in WhatsApp from a real placement, with the lines that were sent. */
export function trackOrderSent(
  lines: readonly CartLine[],
  send: Send = track,
): void {
  send('order_sent', itemsData(lines));
}
