// @ts-check

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// The public address of the store: the sitemap, robots.txt and the share tags are built from it. Set SITE_URL in
// the build environment; until then the placeholder address is used.
const SITE_PLACEHOLDER = 'https://biofitpro-store.pages.dev';

// https://astro.build/config
export default defineConfig({
  site: process.env.SITE_URL || SITE_PLACEHOLDER,
  vite: {
    plugins: [tailwindcss()],
  },
});
