// The Playwright `test` every spec uses. Its one job beyond Playwright's own: no request leaves the machine.
// Every request to a host other than the preview server is recorded and aborted, so a spec can never reach
// WhatsApp, an analytics service, a font host or an embed. The recorded requests are in `traffic`.
import { test as base, expect } from '@playwright/test';

export interface Traffic {
  /** Every URL aimed at wa.me or another WhatsApp host: recorded, never sent. */
  whatsapp: string[];
  /** The host of every other request that left the preview server: recorded, never sent. */
  outside: string[];
}

const WHATSAPP_HOSTS = ['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'];

export const test = base.extend<{ traffic: Traffic }>({
  traffic: [
    async ({ context, baseURL }, use) => {
      const own = new URL(baseURL ?? 'http://127.0.0.1').host;
      const traffic: Traffic = { whatsapp: [], outside: [] };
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
    },
    { auto: true },
  ],
});

export { expect };
