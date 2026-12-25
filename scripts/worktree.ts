// Worktrees for task branches. Run from the repo root:
//   npm run worktree -- new <id> <slug>        add task/<id>-<slug> from main, then install its packages
//   npm run worktree -- install <dir>          install the packages of an existing worktree (`link` is the old name)
//   npm run worktree -- remove <dir> [--force] unlink, delete the folder, then git worktree prune (keeps the branch)
//   npm run worktree -- guard                  does nothing: older projects call it from their preinstall script
// Every worktree has its own node_modules, from a clean install that prefers the local cache, and holds no link that
// points outside it. An older worktree whose node_modules or internal folder link into the main checkout loses those
// links (as links, never followed) before the install. install and remove never touch the main checkout, and remove
// only deletes a worktree of this repo. The folder, the task-id pattern and the package manager come from
// tooling/project.config.ts (worktrees, packageManager). See docs/development.md, "Worktrees".
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  findLinks,
  hasRealInternal,
  linkPointsInside,
  unlinkLink,
  workspaceDirs,
} from './lib/link-modules.ts';
import { loadProjectConfig } from './lib/project-config.ts';

/** What the worktree commands need from tooling/project.config.ts. */
export interface WorktreeSettings {
  /** Folder for the worktrees, relative to the main checkout. */
  readonly folder: string;
  /** RegExp source a task id must match. */
  readonly taskId: string;
  readonly packageManager: 'npm' | 'pnpm';
  readonly defaultBranch: string;
}

export const DEFAULT_SETTINGS: WorktreeSettings = {
  folder: '../worktrees',
  taskId: '^\\d+\\.\\d+[a-z]$',
  packageManager: 'npm',
  defaultBranch: 'main',
};

const CLEAN_INSTALL = {
  npm: 'npm ci --prefer-offline',
  pnpm: 'pnpm install --frozen-lockfile --prefer-offline',
} as const;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function git(
  cwd: string,
  args: string[],
): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
  });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function gitText(cwd: string, args: string[]): string {
  const result = git(cwd, args);
  if (result.status !== 0)
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr.trim()}`);
  return result.stdout.trim();
}

export function worktreesDir(
  mainRoot: string,
  settings: WorktreeSettings = DEFAULT_SETTINGS,
): string {
  return resolve(mainRoot, settings.folder);
}

// True when internal/ is a separate repo cloned into the main checkout: git-ignored there. A tracked internal/ is
// checked out in every worktree like any other folder.
export function internalIsSeparate(mainRoot: string): boolean {
  return git(mainRoot, ['check-ignore', '-q', 'internal']).status === 0;
}

// The steps of setUp that a test replaces, so it installs no real packages. The defaults are the real ones.
export interface SetUpSteps {
  readonly install: (dir: string, command: string) => void;
  readonly unlink: (path: string) => void;
}

function runInstall(dir: string, command: string): void {
  const install = spawnSync(command, {
    cwd: dir,
    stdio: 'inherit',
    shell: true,
  });
  if (install.status !== 0) throw new Error(`${command} failed in ${dir}`);
}

// Gives the worktree its own packages. A link left by an older worktree (node_modules or internal pointing
// into the main checkout) is unlinked first, as a link and without following it, because a clean
// install deletes node_modules and must never reach the main checkout through one. Nothing is installed until none is
// left. What remains of that older node_modules is deleted too: pnpm would stop to ask about a folder it did not make.
function setUp(
  dir: string,
  settings: WorktreeSettings,
  steps: Partial<SetUpSteps>,
): void {
  const { install = runInstall, unlink = unlinkLink } = steps;
  const unlinked = unlinkOutsideLinks(
    dir,
    unlink,
    'install',
    'nothing was installed',
  );
  if (unlinked > 0) {
    console.log(`unlinked ${unlinked} links that pointed outside ${dir}`);
    for (const folder of ['', ...workspaceDirs(dir)])
      deleteTree(join(dir, folder, 'node_modules'));
  }
  install(dir, CLEAN_INSTALL[settings.packageManager]);
}

export function newWorktree(
  mainRoot: string,
  id: string,
  slug: string,
  settings: WorktreeSettings = DEFAULT_SETTINGS,
  steps: Partial<SetUpSteps> = {},
): string {
  if (!new RegExp(settings.taskId).test(id))
    throw new Error(`task id "${id}" must match ${settings.taskId}`);
  if (!SLUG.test(slug))
    throw new Error(`slug "${slug}" must be lowercase words joined by dashes`);
  const branch = `task/${id}-${slug}`;
  const dir = join(worktreesDir(mainRoot, settings), id);
  if (existsSync(dir)) throw new Error(`${dir} already exists`);
  if (
    git(mainRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`])
      .status === 0
  ) {
    throw new Error(`branch ${branch} already exists`);
  }
  mkdirSync(worktreesDir(mainRoot, settings), { recursive: true });
  gitText(mainRoot, [
    'worktree',
    'add',
    '-b',
    branch,
    dir,
    settings.defaultBranch,
  ]);
  try {
    setUp(dir, settings, steps);
  } catch (error) {
    throw new Error(
      `worktree ${dir} is created on ${branch}, but setup failed: ${(error as Error).message}. ` +
        'Fix it and run `install`, or `remove` the worktree.',
    );
  }
  return dir;
}

// True when dir is the main checkout, compared by realpath so a junction or another spelling is caught too.
function isMainCheckout(mainRoot: string, dir: string): boolean {
  return (
    existsSync(dir) &&
    realpathSync.native(dir) === realpathSync.native(mainRoot)
  );
}

interface ListedWorktree {
  readonly path: string;
  readonly locked: boolean;
}

// The folders git lists as worktrees of the repo, main included, as real paths, and whether git reports each locked.
function listedWorktrees(mainRoot: string): ListedWorktree[] {
  const listed: ListedWorktree[] = [];
  for (const block of gitText(mainRoot, [
    'worktree',
    'list',
    '--porcelain',
  ]).split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/);
    const head = lines.find((line) => line.startsWith('worktree '));
    if (head === undefined) continue;
    const path = head.slice('worktree '.length);
    if (!existsSync(path)) continue;
    listed.push({
      path: realpathSync.native(path),
      locked: lines.some(
        (line) => line === 'locked' || line.startsWith('locked '),
      ),
    });
  }
  return listed;
}

// True when the worktree's index holds a submodule (a gitlink, mode 160000), which git worktree remove refuses.
function holdsSubmodule(worktree: string): boolean {
  return gitText(worktree, ['ls-files', '--stage'])
    .split('\n')
    .some((line) => line.startsWith('160000 '));
}

// The merge or rebase still in progress in the worktree, or undefined. Its state lives in the worktree's own git
// folder, so deleting the folder loses it. git itself removes a clean worktree that is in one of these; remove refuses.
function operationInProgress(worktree: string): string | undefined {
  const states: readonly (readonly [string, string])[] = [
    ['MERGE_HEAD', 'a merge'],
    ['rebase-merge', 'a rebase'],
    ['rebase-apply', 'a rebase'],
  ];
  for (const [gitPath, label] of states) {
    const path = resolve(
      worktree,
      gitText(worktree, ['rev-parse', '--git-path', gitPath]),
    );
    if (existsSync(path)) return label;
  }
  return undefined;
}

// Installs the packages of an existing worktree of this repository (see setUp).
export function installWorktree(
  mainRoot: string,
  dir: string,
  settings: WorktreeSettings = DEFAULT_SETTINGS,
  steps: Partial<SetUpSteps> = {},
): void {
  const abs = existsSync(dir) ? realpathSync.native(dir) : resolve(dir);
  if (isMainCheckout(mainRoot, abs)) {
    throw new Error(
      `${abs} is the main checkout; worktree.ts never removes it or installs in it`,
    );
  }
  if (!listedWorktrees(mainRoot).some((worktree) => worktree.path === abs)) {
    throw new Error(`${abs} is not a worktree of this repository`);
  }
  setUp(abs, settings, steps);
}

// The steps of removeWorktree that a test replaces to simulate a failure. The defaults are the real ones.
export interface RemoveSteps {
  readonly unlink: (path: string) => void;
  readonly deleteFolder: (path: string) => void;
}

function deleteTree(path: string): void {
  // Windows can report a folder as not empty while its files are still being released, so the deletion is retried.
  rmSync(path, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 200,
  });
}

// Every link under dir that does not resolve to a place inside it. A link whose target is gone counts too.
function outsideLinks(dir: string): string[] {
  return findLinks(dir).filter((link) => !linkPointsInside(link, dir));
}

// Unlinks one link, or stops the work with a message that names it and says what is left (state). The link
// is never followed. command is the one to run again after the link is removed by hand.
function unlinkOrStop(
  link: string,
  unlink: (path: string) => void,
  command: string,
  state: string,
): void {
  try {
    unlink(link);
  } catch (error) {
    throw new Error(
      `${link} is a link that could not be unlinked (${(error as Error).message}); ${state}. Remove it by hand, then run ${command} again`,
    );
  }
}

// Unlinks every link under dir that points outside it, at any depth (a build tool can leave some
// in its output folder), without following it. The folder is scanned again and the work stops unless no such link is left,
// so nothing that follows is done while a link into the main checkout exists. Returns how many were unlinked.
function unlinkOutsideLinks(
  dir: string,
  unlink: (path: string) => void,
  command: string,
  state: string,
): number {
  const outside = outsideLinks(dir);
  for (const link of outside) unlinkOrStop(link, unlink, command, state);
  const left = outsideLinks(dir);
  if (left.length > 0) {
    throw new Error(
      `${left[0]} is still a link that points outside the worktree after it was unlinked; ${state}. Remove it by hand, then run ${command} again`,
    );
  }
  return outside.length;
}

export function removeWorktree(
  mainRoot: string,
  dir: string,
  force: boolean,
  steps: Partial<RemoveSteps> = {},
): void {
  const { unlink = unlinkLink, deleteFolder = deleteTree } = steps;
  const abs = existsSync(dir) ? realpathSync.native(dir) : resolve(dir);
  if (isMainCheckout(mainRoot, abs)) {
    throw new Error(
      `${abs} is the main checkout; worktree.ts never removes it or installs in it`,
    );
  }
  const listed = listedWorktrees(mainRoot).find(
    (worktree) => worktree.path === abs,
  );
  if (listed === undefined) {
    throw new Error(`${abs} is not a worktree of this repository`);
  }
  // git refuses a locked worktree unless it is locked twice and forced. remove refuses it even with --force.
  if (listed.locked) {
    throw new Error(
      `${abs} is locked; run git worktree unlock ${abs} first. remove refuses a locked worktree, even with --force`,
    );
  }
  // Not looked up with --force: a deletion that stopped partway can have taken the .git file git needs to answer.
  const operation = force ? undefined : operationInProgress(abs);
  if (operation !== undefined) {
    throw new Error(
      `${abs} has ${operation} in progress; finish or abort it, or pass --force`,
    );
  }
  if (!force && holdsSubmodule(abs)) {
    throw new Error(
      `${abs} contains a submodule, which git worktree remove also refuses; pass --force to remove it`,
    );
  }
  if (!force && internalIsSeparate(mainRoot) && hasRealInternal(abs)) {
    throw new Error(
      `${join(abs, 'internal')} is a real folder, not a link, and removing the worktree would delete it; move its files out, or pass --force`,
    );
  }
  if (!force && gitText(abs, ['status', '--porcelain']) !== '') {
    throw new Error(
      `${abs} has changes; commit or stash them, or pass --force`,
    );
  }
  const unlinked = unlinkOutsideLinks(
    abs,
    unlink,
    'remove',
    'nothing was deleted',
  );
  console.log(`unlinked ${unlinked} links that pointed outside the worktree`);
  // The install's own links (workspace packages, pnpm's store) point into the worktree: they are removed as links too.
  for (const link of findLinks(abs))
    unlinkOrStop(link, unlink, 'remove', 'the folder was not deleted');
  // The folder goes before git sees it: git worktree remove would follow a link left in it.
  deleteFolder(abs);
  gitText(mainRoot, ['worktree', 'prune']);
}

// The main checkout, found through git's common folder, so the commands work from a linked worktree too.
export function mainCheckout(cwd: string): string {
  const commonDir = gitText(cwd, [
    'rev-parse',
    '--path-format=absolute',
    '--git-common-dir',
  ]);
  return realpathSync(dirname(commonDir));
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  const force = rest.includes('--force');
  const args = rest.filter((arg) => !arg.startsWith('--'));
  try {
    // Nothing to guard since every worktree has its own packages. Exits before the config is read.
    if (command === 'guard') return 0;
    const project = await loadProjectConfig();
    const settings: WorktreeSettings = {
      ...project.worktrees,
      packageManager: project.packageManager,
      defaultBranch: project.defaultBranch,
    };
    switch (command) {
      case 'new': {
        const [id, slug] = args;
        if (id === undefined || slug === undefined)
          throw new Error('usage: new <id> <slug>');
        console.log(
          `created ${newWorktree(mainCheckout(process.cwd()), id, slug, settings)}`,
        );
        return 0;
      }
      case 'install':
      case 'link':
        if (args[0] === undefined) throw new Error('usage: install <dir>');
        installWorktree(mainCheckout(process.cwd()), args[0], settings);
        return 0;
      case 'remove': {
        if (args[0] === undefined)
          throw new Error('usage: remove <dir> [--force]');
        removeWorktree(mainCheckout(process.cwd()), args[0], force);
        return 0;
      }
      default:
        throw new Error('usage: worktree.ts new | install | remove');
    }
  } catch (error) {
    console.error((error as Error).message);
    return 1;
  }
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  process.exitCode = await main(process.argv.slice(2));
}
