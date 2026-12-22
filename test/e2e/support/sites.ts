// The ports of the two built sites the browser suite runs against. The Playwright config starts both: the normal
// preview (the shipped, labeled buy bar) and a copy with the compact phone bar (tooling/e2e-compact-bar-site.ts). The
// specs of the compact bar aim their baseURL at the copy, and a spec that must hold for both styles loops over
// BAR_STYLES.
export const LABELED_PORT = 4399;
export const LABELED_ORIGIN = `http://127.0.0.1:${LABELED_PORT}`;
export const COMPACT_PORT = 4398;
export const COMPACT_ORIGIN = `http://127.0.0.1:${COMPACT_PORT}`;

/** The two styles of the product page's buy bar and the site that has each. */
export const BAR_STYLES = [
  { style: 'labeled', origin: LABELED_ORIGIN },
  { style: 'compact', origin: COMPACT_ORIGIN },
] as const;
