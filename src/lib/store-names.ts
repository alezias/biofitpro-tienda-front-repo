/**
 * The fixed names of this store, in one place: the keys of the data the site keeps in the visitor's browser, the
 * site's addresses and the project's name. A new store changes the values here and the short list in
 * docs/store-and-core.md. An existing store never changes a saved-data key: the visitor's cart and orders sit under
 * it, and a new key would open empty.
 *
 * Browser-safe: it imports only the theme key, so browser code, the build and the scripts can all read it.
 */

import { THEME_KEY } from './theme-key.ts';

// Each key starts with the store's prefix, biofitpro-. The keys are written out in full, not built from a prefix
// constant: the bundled browser code would then hold the bare prefix as a string of its own, and the demo check
// reads that as the store's name.

/** The cart lines (src/lib/cart.ts). */
export const CART_KEY = 'biofitpro-cart';

/** The recent orders sent to WhatsApp (src/lib/cart.ts). */
export const ORDERS_KEY = 'biofitpro-orders';

/** The single order kept before the list existed: read once, then cleared (src/lib/cart.ts). */
export const LEGACY_ORDER_KEY = 'biofitpro-last-order';

/** The light or dark choice, defined in theme-key.ts. The script in the head of each page reads it before the first paint. */
export { THEME_KEY };

/** Every saved-data key above. The demo check looks for them in the built demo. */
export const SAVED_DATA_KEYS: readonly string[] = [
  CART_KEY,
  ORDERS_KEY,
  LEGACY_ORDER_KEY,
  THEME_KEY,
];

/** The address used when SITE_URL is not set: the sitemap, robots.txt and the share tags are built from it (astro.config.mjs). */
export const SITE_PLACEHOLDER_URL = 'https://biofitpro-store.pages.dev';

/** The live store, which scripts/lighthouse.ts measures by default. */
export const LIVE_SITE_URL = 'https://biofitproec.zirqi.com';

/** The demo store's address: its canonical links and sitemap are built from it (scripts/build-demo.ts). */
export const DEMO_SITE_URL = 'https://madrugal.zirqi.com';

/** The project's name (tooling/project.config.ts). Its worktree folder is named from it. */
export const PROJECT_NAME = 'biofitpro-store';
