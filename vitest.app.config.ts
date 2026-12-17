// The app's unit tests, with the app's own build setup, so a test sees the same transforms as the build.
// Tests that need a DOM set it per file: `// @vitest-environment happy-dom` on the first line.
// The end-to-end and browser suites have their own configs (vitest.e2e.config.ts, vitest.browser.config.ts) and are
// not listed here; they run from check.e2e in tooling/project.config.ts.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    name: 'app',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
