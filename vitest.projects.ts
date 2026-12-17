// The unit-test projects. Shared by vitest.config.ts (the coverage run) and tooling/vitest/vitest.mutation.config.ts
// (Stryker takes one config per run), so a project is listed in one place. The app's project lives in
// vitest.app.config.ts, which reuses the app's own Vite setup. With workspaces, add one entry per package.
import type { TestProjectConfiguration } from 'vitest/config';

export const UNIT_PROJECTS: TestProjectConfiguration[] = [
  'vitest.app.config.ts',
  {
    // The shared scripts (check, worktree, mutation). Not in coverage: the coverage include lists src only.
    test: {
      name: 'scripts',
      root: 'scripts',
      include: ['**/*.test.ts'],
    },
  },
];
