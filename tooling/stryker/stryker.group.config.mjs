// One Stryker group of tooling/project.config.ts (mutation.groups). scripts/stryker-changed.ts sets STRYKER_GROUP and
// STRYKER_VITEST_CONFIG for each group it runs. The base config with the group's Vitest config and its own incremental
// file, so a focused run does not execute every package's tests or overwrite another group's report.
// Use: node scripts/stryker-changed.ts --run   (never `npx stryker run`; scripts/stryker-run.mjs isolates the run)
import { readFileSync } from 'node:fs';

const base = JSON.parse(
  readFileSync(new URL('./stryker.config.json', import.meta.url), 'utf8'),
);
// Unset when a tool only reads the config (Knip's Stryker plugin): the name `all` keeps it loadable. A real run always
// comes through scripts/stryker-changed.ts, which sets it.
const group = process.env.STRYKER_GROUP || 'all';
if (!/^[a-z0-9][a-z0-9-]*$/.test(group)) {
  throw new Error(`STRYKER_GROUP "${group}" is not a group name`);
}

export default {
  ...base,
  vitest: {
    ...base.vitest,
    configFile: process.env.STRYKER_VITEST_CONFIG || base.vitest.configFile,
  },
  incrementalFile: `reports/stryker-triage-${group}.json`,
  reporters: ['clear-text', 'progress', 'json'],
  // The JSON report is judged by scripts/lib/stryker-reports.ts, so Stryker never fails on the score.
  jsonReporter: { fileName: `reports/mutation/triage-${group}.json` },
  thresholds: { ...base.thresholds, break: null },
};
