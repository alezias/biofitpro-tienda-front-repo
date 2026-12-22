// The browser suite: Chromium against the built site (`npm run build` first, then `astro preview` on dist/).
// Run it with `npm run test:e2e`, or as the end-to-end step of `npm run check -- --e2e`. The setup and the rules are
// in docs/development/testing.md, section 7. No retries: a flaky spec is a bug to fix, not to hide.
import { defineConfig, devices } from '@playwright/test';
import { COMPACT_ORIGIN, COMPACT_PORT } from '../test/e2e/support/sites.ts';

const PORT = 4399;
const ORIGIN = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: '../test/e2e',
  testMatch: '**/*.spec.ts',
  outputDir: '../reports/e2e/results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  use: {
    baseURL: ORIGIN,
    // Fixed values, so a result does not depend on the machine's language or time zone.
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      // The phone specs run only in the project below.
      grepInvert: /@mobile/,
    },
    {
      // A Pixel-class phone: touch, the mobile viewport rules, 390 px wide. It runs only the specs tagged @mobile.
      name: 'mobile',
      grep: /@mobile/,
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 390, height: 664 },
        // A phone keeps the page it left in the back/forward cache and shows it again on Back, open menu and all, so
        // the specs of Back need a real restore. Two things stop one by default: Playwright starts Chromium with the
        // cache off (the switch dropped below), and the headless shell it runs by default never uses the cache. The
        // `chromium` channel is the full browser, which is installed with `playwright install chromium`.
        channel: 'chromium',
        launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] },
      },
    },
  ],
  webServer: [
    {
      command: `npx astro preview --host 127.0.0.1 --port ${PORT}`,
      cwd: '..',
      url: ORIGIN,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `node tooling/e2e-compact-bar-site.ts ${COMPACT_PORT}`,
      cwd: '..',
      url: COMPACT_ORIGIN,
      reuseExistingServer: false,
      // A cold build of the copy: the images are processed again.
      timeout: 240_000,
    },
  ],
});
