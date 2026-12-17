// The project's settings for the shared scripts: check.ts, worktree.ts, stryker-*.ts and check-comment-ids.ts read
// them from tooling/project.config.ts, so those scripts are the same in every project and only that file differs.
// The types live here; loadProjectConfig() reads and checks the file. Kept free of side effects so the tests can
// pass a config object straight to the functions that use it.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** One command of `npm run check`. A gate fails the run; a report only prints. */
export interface CheckStep {
  readonly name: string;
  readonly command: string;
  readonly kind?: 'gate' | 'report';
  /** A tool outside the package manager: probe it first and skip the step (fail it on CI) when it is missing. */
  readonly requires?: { readonly probe: string; readonly hint: string };
}

/** One Stryker group: the files it mutates and the Vitest config that holds the tests that kill them. */
export interface MutationGroup {
  readonly name: string;
  /** Repo-relative prefixes with forward slashes. The first group with a matching prefix wins. */
  readonly prefixes: readonly string[];
  /** Repo-relative Vitest config that runs only this group's tests. Defaults to tooling/vitest/vitest.mutation.config.ts. */
  readonly vitestConfig?: string;
}

export interface ProjectConfig {
  /** Short lowercase name: used for the worktree folder, temp folders and the CI git identity. */
  readonly name: string;
  readonly packageManager: 'npm' | 'pnpm';
  readonly defaultBranch: string;
  readonly check: {
    readonly fast: readonly CheckStep[];
    readonly e2e: readonly CheckStep[];
  };
  readonly worktrees: {
    /** Folder for task worktrees, relative to the main checkout. */
    readonly folder: string;
    /** Source of a RegExp that a task id must match, such as ^\d+\.\d+[a-z]$. */
    readonly taskId: string;
  };
  readonly mutation: {
    /** off: no Stryker. diff: changed files only (on PRs). full: diff plus the nightly whole-repo run. */
    readonly level: 'off' | 'diff' | 'full';
    /** The floors are fixed in scripts/lib/stryker-score.ts: 75 for the set, 80 per file (tooling/mutation-waivers.json lowers one). */
    readonly groups: readonly MutationGroup[];
  };
  readonly comments: {
    /** Path prefixes that are never scanned, on top of docs/, internal/, tests and fixtures. */
    readonly skip: readonly string[];
    /** Extra forbidden patterns (RegExp sources), such as the project's internal document names. */
    readonly forbidden: readonly string[];
  };
}

export const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CONFIG_PATH = join(REPO_ROOT, 'tooling', 'project.config.ts');

function fail(message: string): never {
  throw new Error(`tooling/project.config.ts: ${message}`);
}

/** Checks the shape of a loaded config and returns it typed. Throws with the first problem found. */
export function validateProjectConfig(value: unknown): ProjectConfig {
  if (typeof value !== 'object' || value === null)
    fail('the default export must be an object');
  const config = value as Partial<ProjectConfig>;
  if (
    typeof config.name !== 'string' ||
    !/^[a-z0-9][a-z0-9-]*$/.test(config.name)
  )
    fail('name must be lowercase letters, digits and dashes');
  if (config.packageManager !== 'npm' && config.packageManager !== 'pnpm')
    fail('packageManager must be npm or pnpm');
  if (typeof config.defaultBranch !== 'string' || config.defaultBranch === '')
    fail('defaultBranch must be a branch name');
  if (!Array.isArray(config.check?.fast) || !Array.isArray(config.check?.e2e))
    fail('check.fast and check.e2e must be lists (empty is fine)');
  for (const step of [...config.check.fast, ...config.check.e2e]) {
    if (typeof step?.name !== 'string' || typeof step.command !== 'string')
      fail('every check step needs a name and a command');
  }
  if (
    typeof config.worktrees?.folder !== 'string' ||
    typeof config.worktrees.taskId !== 'string'
  )
    fail('worktrees.folder and worktrees.taskId must be strings');
  new RegExp(config.worktrees.taskId);
  const mutation = config.mutation;
  if (
    mutation === undefined ||
    !['off', 'diff', 'full'].includes(mutation.level)
  )
    fail('mutation.level must be off, diff or full');
  if (!Array.isArray(mutation.groups)) fail('mutation.groups must be a list');
  const names = new Set<string>();
  for (const group of mutation.groups) {
    if (
      typeof group?.name !== 'string' ||
      !/^[a-z0-9][a-z0-9-]*$/.test(group.name)
    )
      fail(
        'a mutation group name must be lowercase letters, digits and dashes',
      );
    if (names.has(group.name))
      fail(`mutation group ${group.name} is listed twice`);
    names.add(group.name);
    if (!Array.isArray(group.prefixes) || group.prefixes.length === 0)
      fail(`mutation group ${group.name} needs at least one prefix`);
  }
  if (mutation.level !== 'off' && mutation.groups.length === 0)
    fail(
      'mutation.level is on but there is no group; add one or set level to off',
    );
  if (
    !Array.isArray(config.comments?.skip) ||
    !Array.isArray(config.comments?.forbidden)
  )
    fail('comments.skip and comments.forbidden must be lists');
  for (const source of config.comments.forbidden) new RegExp(source);
  return config as ProjectConfig;
}

/** Imports tooling/project.config.ts (or `path`) and validates it. */
export async function loadProjectConfig(
  path: string = CONFIG_PATH,
): Promise<ProjectConfig> {
  if (!existsSync(path))
    fail(`not found at ${path}; copy it from the template`);
  const module = (await import(pathToFileURL(path).href)) as {
    default?: unknown;
  };
  return validateProjectConfig(module.default);
}
