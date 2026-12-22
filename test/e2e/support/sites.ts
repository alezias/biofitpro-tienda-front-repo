// The port of the second built site, the one with the compact phone bar. The Playwright config starts it
// (tooling/e2e-compact-bar-site.ts), and the specs of that bar aim their baseURL at it.
export const COMPACT_PORT = 4398;
export const COMPACT_ORIGIN = `http://127.0.0.1:${COMPACT_PORT}`;
