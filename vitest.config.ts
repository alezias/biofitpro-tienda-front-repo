// The unified unit-test run: every project's unit tests in one Vitest run, with one coverage report and floors
// (`npm run coverage`, a step of `npm run check`). The projects are shared with tooling/vitest/vitest.mutation.config.ts.
// Vitest reads coverage options only from the root config, so the include, exclusions and floors live here.
import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';
import { UNIT_PROJECTS } from './vitest.projects.ts';

// At most 5 workers: each takes memory, and several agents may run tests on one machine. Fewer on a small machine.
// Set as the environment variable so that it reaches every project; a config option reaches only some.
process.env.VITEST_MAX_WORKERS ??= String(
  Math.max(1, Math.min(5, availableParallelism() - 1)),
);

export default defineConfig({
  test: {
    projects: UNIT_PROJECTS,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // reports/ is git-ignored (generated reports).
      reportsDirectory: 'reports/coverage',
      // 80 / 90 / 80 / 80 for every package. With workspaces, one glob per package, so a weak package cannot hide
      // behind strong ones. A file that cannot reasonably meet them is excluded below, only after the user approves.
      thresholds: {
        'src/**': { lines: 80, functions: 90, branches: 80, statements: 80 },
      },
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
        // Astro's content config is read by the build, not called by code.
        'src/content.config.ts',
      ],
    },
  },
});
