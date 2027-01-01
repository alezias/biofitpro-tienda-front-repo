// This project's settings for the shared scripts (scripts/check.ts, scripts/worktree.ts, scripts/stryker-*.ts,
// scripts/check-comment-ids.ts). The scripts come from DevTemplate and stay the same in every project; this file is
// the project's own. The types and their meaning: scripts/lib/project-config.ts.
import type { ProjectConfig } from '../scripts/lib/project-config.ts';
import { PROJECT_NAME } from '../src/lib/store-names.ts';

const config: ProjectConfig = {
  name: PROJECT_NAME,
  packageManager: 'npm',
  defaultBranch: 'main',
  check: {
    // `npm run check` (and `-- --fast`). One after another; a failure does not stop the run.
    // Add a step when its tool has something to check (DevTemplate PLAYBOOK, stage 2).
    fast: [
      { name: 'tsc', command: 'npm run typecheck' },
      { name: 'astro check', command: 'npm run check:astro' },
      { name: 'eslint astro', command: 'npm run lint:astro' },
      { name: 'biome lint', command: 'npm run lint' },
      { name: 'biome format', command: 'npm run format:check' },
      { name: 'unit tests + coverage', command: 'npm run coverage' },
      { name: 'knip', command: 'npm run knip' },
      { name: 'depcruise', command: 'npm run depcruise' },
      { name: 'comment ids', command: 'npm run check:comments' },
      {
        name: 'osv-scanner',
        command: 'npm run audit',
        requires: {
          probe: 'osv-scanner --version',
          hint: 'winget install Google.OSVScanner',
        },
      },
    ],
    // `npm run check -- --e2e`: the end-to-end and browser suites (PLAYBOOK stage 3). The browser suite runs against
    // the built site, so the build comes first.
    e2e: [
      { name: 'build', command: 'npm run build' },
      {
        name: 'browser suite (Playwright)',
        command: 'npm run test:e2e',
        requires: {
          probe:
            "node -e \"process.exit(require('node:fs').existsSync(require('playwright').chromium.executablePath()) ? 0 : 1)\"",
          hint: 'npx playwright install chromium',
        },
      },
    ],
  },
  worktrees: {
    folder: `../${PROJECT_NAME}-wt`,
    taskId: '^\\d+\\.\\d+[a-z]$',
  },
  mutation: {
    // off | diff (changed files on each PR) | full (diff plus the nightly whole-repo run). PLAYBOOK stage 2 and 4.
    // The level decides what CI runs by itself; a requested run (mutation-branch.yml, --even-if-off) ignores it.
    level: 'off',
    // First matching prefix wins. Split a group when its nightly shard passes about 60 minutes.
    groups: [{ name: 'app', prefixes: ['src/'] }],
  },
  comments: {
    skip: ['src/content/', 'public/'],
    forbidden: [],
  },
};

export default config;
