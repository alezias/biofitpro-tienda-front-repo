// The Vitest config that Stryker runs (stryker.config.json, vitest.configFile; a group can name its own in
// mutation.groups of tooling/project.config.ts). Stryker takes one config per run, so it lists every unit project.
import { defineConfig } from 'vitest/config';
import { UNIT_PROJECTS } from '../../vitest.projects.ts';

// Stryker copies the repo into a temp export; scripts/stryker-run.mjs puts it outside any git repo. The ceiling also
// stops git's search for a repo at the sandbox folder, so a mutant that changes the cwd of a git call cannot reach the
// real checkout.
if (process.cwd().includes('.stryker-tmp')) {
  process.env.GIT_CEILING_DIRECTORIES = process.cwd();
}

export default defineConfig({
  test: {
    projects: UNIT_PROJECTS,
  },
});
