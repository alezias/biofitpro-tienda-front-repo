// @ts-check

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// The public address of the store: the sitemap, robots.txt and the share tags are built from it. Set SITE_URL in
// the build environment; until then the placeholder address is used.
const SITE_PLACEHOLDER = 'https://biofitpro-store.pages.dev';

// https://astro.build/config
export default defineConfig({
  site: process.env.SITE_URL || SITE_PLACEHOLDER,
  // Stylesheets stay external. Inlining the page CSS (about 12 KB compressed) repeats it in every page's HTML and
  // did not make the first paint faster on the measured pages.
  build: { inlineStylesheets: 'auto' },
  // Links opt in with data-astro-prefetch, so the cart, WhatsApp and other links are never prefetched. Astro
  // already skips other origins and, unless a link asks for a tap, data-saver and slow connections.
  prefetch: { prefetchAll: false },
  vite: {
    plugins: [tailwindcss()],
    // Scripts sent to the browser cannot read the environment. The CMS preview server makes this same
    // definition itself; here it serves a preview build made by hand.
    define: process.env.CMS_PREVIEW
      ? { 'import.meta.env.CMS_PREVIEW': 'true' }
      : {},
  },
});
