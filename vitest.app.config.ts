// The app's unit tests, with the app's own build setup, so a test sees the same transforms as the build.
// Tests that need a DOM set it per file: `// @vitest-environment happy-dom` on the first line.
// The end-to-end and browser suites are not set up yet. When they exist, they get their own configs, which are not
// listed here; they run from check.e2e in tooling/project.config.ts.
import { getViteConfig } from 'astro/config';
import { MAX_WORKERS } from './vitest.projects.ts';

export default getViteConfig({
  test: {
    name: 'app',
    include: ['src/**/*.test.{ts,tsx}'],
    maxWorkers: MAX_WORKERS,
  },
});
