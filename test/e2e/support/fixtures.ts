// The Playwright `test` every spec uses. Its one job beyond Playwright's own: no request leaves the machine.
// Every request to a host other than the preview server is recorded and aborted, so a spec can never reach
// WhatsApp, an analytics service, a font host or an embed. The recorded requests are in `traffic`.
// A request on any scheme that could open an app (whatsapp:, intent:, tel:, ...) is recorded too, and the test
// fails at its end if there was one: no spec may ever hand the browser a link that leaves the page.
import { test as base, expect } from '@playwright/test';

export interface Traffic {
  /** Every URL aimed at wa.me or another WhatsApp host: recorded, never sent. */
  whatsapp: string[];
  /** The host of every other request that left the preview server: recorded, never sent. */
  outside: string[];
  /** Every request on a scheme other than http(s), data, blob or about: one fails the test at its end. */
  appSchemes: string[];
}

export const WHATSAPP_HOSTS = ['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'];
/** The schemes a page uses on its own; any other can open an app or leave the machine. */
const PAGE_SCHEMES = ['http:', 'https:', 'data:', 'blob:', 'about:'];

export const test = base.extend<{ traffic: Traffic }>({
  traffic: [
    async ({ context, baseURL }, use) => {
      const own = new URL(baseURL ?? 'http://127.0.0.1').host;
      const traffic: Traffic = { whatsapp: [], outside: [], appSchemes: [] };
      // Chromium reports a link, a window.open, a location change or an iframe aimed at an app scheme as a request,
      // and fails it at once, so the context sees every one.
      context.on('request', (request) => {
        const { protocol } = new URL(request.url());
        if (!PAGE_SCHEMES.includes(protocol))
          traffic.appSchemes.push(request.url());
      });
      await context.route(
        (url) => url.protocol.startsWith('http') && url.host !== own,
        async (route) => {
          const url = new URL(route.request().url());
          if (WHATSAPP_HOSTS.includes(url.host))
            traffic.whatsapp.push(url.href);
          else traffic.outside.push(url.host);
          await route.abort();
        },
      );
      await use(traffic);
      expect(
        traffic.appSchemes,
        'requests on a scheme that could open an app',
      ).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
