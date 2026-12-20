// The browser suite: Chromium against the built site (`npm run build` first, then `astro preview` on dist/).
// Run it with `npm run test:e2e`, or as the end-to-end step of `npm run check -- --e2e`. The setup and the rules are
// in docs/development/testing.md, section 7. No retries: a flaky spec is a bug to fix, not to hide.
import { defineConfig, devices } from '@playwright/test';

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
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx astro preview --host 127.0.0.1 --port ${PORT}`,
    cwd: '..',
    url: ORIGIN,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
