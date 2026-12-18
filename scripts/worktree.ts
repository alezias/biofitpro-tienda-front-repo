// Worktrees for task branches. Run from the repo root:
//   npm run worktree -- new <id> <slug> [--own-install]   add task/<id>-<slug> from main, then link
//   npm run worktree -- link <dir> [--replace]             build or refresh node_modules junctions in <dir> (no default folder)
//                                                          (--replace: first remove <dir>'s node_modules, if it has the marker)
//   npm run worktree -- remove <dir> [--force]             unlink, check that no link is left, delete the folder, prune git's
//                                                          record (keeps the branch; --force skips the uncommitted-changes check only)
//   npm run worktree -- guard                              exits 1 in a linked worktree (root preinstall)
// The main checkout is never linked or removed. On npm 11 the root preinstall guard runs too late to protect
// the links, because npm has already started changing node_modules: never run an install in a linked worktree.
// The folder, the task-id pattern and the package manager come from tooling/project.config.ts (worktrees, packageManager).
// The usual folder is ../<name>-wt, next to the repo. See docs/development.md, "Worktrees".
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  findLinks,
  hasRealInternal,
  isOwnInstall,
  linkInternal,
  linkModules,
  linkWorkspaces,
  MARKER,
  removeInternalLink,
  removeLinkedModules,
  type Unlink,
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

const LOCKFILE = { npm: 'package-lock.json', pnpm: 'pnpm-lock.yaml' } as const;
const CLEAN_INSTALL = {
  npm: 'npm ci',
  pnpm: 'pnpm install --frozen-lockfile',
} as const;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DEPENDENCY_KEYS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
  'overrides',
  'workspaces',
] as const;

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

// The dependency fields of package.json (scripts and metadata do not change what is installed).
function dependencyShape(path: string): string {
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as Record<
    string,
    unknown
  >;
  return JSON.stringify(
    DEPENDENCY_KEYS.map((key) => [key, manifest[key] ?? null]),
  );
}

// The first file whose dependencies differ from main's, or undefined. A linked worktree shares
// main's packages, so they must match main's; otherwise the task needs its own install.
export function lockfileMismatch(
  mainRoot: string,
  worktreeRoot: string,
  settings: WorktreeSettings = DEFAULT_SETTINGS,
): string | undefined {
  if (
    dependencyShape(join(mainRoot, 'package.json')) !==
    dependencyShape(join(worktreeRoot, 'package.json'))
  ) {
    return 'package.json';
  }
  const lockfile = LOCKFILE[settings.packageManager];
  const lockInMain = readFileSync(join(mainRoot, lockfile), 'utf8');
  const lockInWorktree = readFileSync(join(worktreeRoot, lockfile), 'utf8');
  return lockInMain === lockInWorktree ? undefined : lockfile;
}

// True when internal/ is a separate repo cloned into the main checkout: git-ignored there. A tracked internal/ is
// checked out in every worktree like any other folder, so it needs no link.
export function internalIsSeparate(mainRoot: string): boolean {
  return git(mainRoot, ['check-ignore', '-q', 'internal']).status === 0;
}

function setUp(
  mainRoot: string,
  dir: string,
  ownInstall: boolean,
  settings: WorktreeSettings,
): void {
  if (internalIsSeparate(mainRoot) && linkInternal(mainRoot, dir))
    console.log(`linked internal/ into ${dir}`);
  if (ownInstall) {
    const command = CLEAN_INSTALL[settings.packageManager];
    const install = spawnSync(command, {
      cwd: dir,
      stdio: 'inherit',
      shell: true,
    });
    if (install.status !== 0) throw new Error(`${command} failed in ${dir}`);
    return;
  }
  const mismatch = lockfileMismatch(mainRoot, dir, settings);
  if (mismatch !== undefined) {
    throw new Error(
      `${mismatch} differs from main's. Merge main into the branch first, or use --own-install.`,
    );
  }
  const summary = linkModules(mainRoot, dir);
  // Workspace packages can have their own node_modules (always with pnpm, sometimes with npm).
  const extra = linkWorkspaces(mainRoot, dir);
  summary.linked += extra.linked;
  summary.copied += extra.copied;
  console.log(
    `linked ${summary.linked} packages, copied ${summary.copied} files into ${dir}`,
  );
}

export function newWorktree(
  mainRoot: string,
  id: string,
  slug: string,
  ownInstall: boolean,
  settings: WorktreeSettings = DEFAULT_SETTINGS,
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
    setUp(mainRoot, dir, ownInstall, settings);
  } catch (error) {
    throw new Error(
      `worktree ${dir} is created on ${branch}, but setup failed: ${(error as Error).message}. ` +
        'Fix it and run `link`, or `remove` the worktree.',
    );
  }
  return dir;
}

// True when both paths are the same folder on disk (links and short names resolved). A missing path is never the same.
function isSameFolder(a: string, b: string): boolean {
  return (
    existsSync(a) &&
    existsSync(b) &&
    realpathSync.native(a) === realpathSync.native(b)
  );
}

// `replace` first removes the folder's own node_modules, for a worktree whose install pruned the links.
// A node_modules without the marker is refused (removeLinkedModules). The main checkout is refused outright:
// with `replace` it would delete its own packages.
export function linkWorktree(
  mainRoot: string,
  dir: string,
  replace: boolean,
  settings: WorktreeSettings = DEFAULT_SETTINGS,
): void {
  const abs = resolve(dir);
  if (isSameFolder(mainRoot, abs))
    throw new Error(
      `${abs} is the main checkout; link only works in a worktree`,
    );
  if (replace) removeLinkedModules(abs);
  setUp(mainRoot, abs, false, settings);
}

// `link` works on the folder it is given. There is no default folder, so a link never lands in the folder
// the command happens to run from.
export function linkFolder(args: readonly string[]): string {
  if (args[0] === undefined) throw new Error('usage: link <dir> [--replace]');
  return args[0];
}

// The folders git lists as worktrees of this checkout, the main checkout included, as real paths.
function listedWorktrees(mainRoot: string): string[] {
  return gitText(mainRoot, ['worktree', 'list', '--porcelain'])
    .split(/\r?\n/)
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length))
    .filter((path) => existsSync(path))
    .map((path) => realpathSync.native(path));
}

// `remove` deletes a folder, so it refuses anything else: the main checkout, a folder git does not list
// as a worktree of this checkout (another project, a plain folder), and a path that does not exist.
function assertLinkedWorktree(mainRoot: string, abs: string): void {
  if (!existsSync(abs)) throw new Error(`${abs} does not exist`);
  if (isSameFolder(mainRoot, abs))
    throw new Error(`${abs} is the main checkout; remove never deletes it`);
  if (!listedWorktrees(mainRoot).includes(realpathSync.native(abs)))
    throw new Error(
      `${abs} is not a linked worktree of this checkout; remove refuses to delete it`,
    );
}

// The steps of removeWorktree that a test replaces to simulate a failure. The defaults are the real ones.
export interface RemoveSteps {
  readonly unlink: Unlink;
  readonly deleteFolder: (path: string) => void;
}

function deleteTree(path: string): void {
  rmSync(path, { recursive: true });
}

// Unlinks every link in the worktree, then deletes the folder with rmSync and prunes git's record.
// git worktree remove would delete through a link it met, so it is not used: the folder is deleted here,
// and only after a walk that does not follow links finds none left. An own install (no marker) is not
// unlinked, since the script made none of its links; the scan decides for it.
export function removeWorktree(
  mainRoot: string,
  dir: string,
  force: boolean,
  steps: Partial<RemoveSteps> = {},
): void {
  const { unlink = unlinkLink, deleteFolder = deleteTree } = steps;
  const abs = resolve(dir);
  assertLinkedWorktree(mainRoot, abs);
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
  removeInternalLink(abs);
  // Workspace folders first, then the root. Links are removed as links; a real folder is walked, never followed.
  let removed = 0;
  const folders = [...workspaceDirs(mainRoot).map((w) => join(abs, w)), abs];
  for (const folder of folders)
    if (!isOwnInstall(folder)) removed += removeLinkedModules(folder, unlink);
  console.log(`unlinked ${removed} entries from ${join(abs, 'node_modules')}`);
  const left = findLinks(abs);
  if (left.length > 0)
    throw new Error(
      `links remain in ${abs}, so the folder is not deleted: ${left.join(', ')}. Remove them by hand, then run remove again.`,
    );
  deleteFolder(abs);
  gitText(mainRoot, ['worktree', 'prune']);
}

// Exit code for the root preinstall: 1 when the folder is a linked worktree.
export function guardLinked(dir: string): number {
  if (!existsSync(join(dir, 'node_modules', MARKER))) return 0;
  console.error(
    'This worktree shares node_modules with main (linked by `npm run worktree`). An install here ' +
      'removes the shared links and reinstalls this worktree alone. For a task that changes dependencies, ' +
      'use `new --own-install`. To go back to the shared packages, run `link --replace`.',
  );
  return 1;
}

// The main checkout, found through git's common folder, so the commands work from a linked worktree too.
function mainCheckout(cwd: string): string {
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
  const ownInstall = rest.includes('--own-install');
  const replace = rest.includes('--replace');
  const args = rest.filter((arg) => !arg.startsWith('--'));
  try {
    if (command === 'guard') return guardLinked(process.cwd());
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
          throw new Error('usage: new <id> <slug> [--own-install]');
        console.log(
          `created ${newWorktree(
            mainCheckout(process.cwd()),
            id,
            slug,
            ownInstall,
            settings,
          )}`,
        );
        return 0;
      }
      case 'link':
        linkWorktree(
          mainCheckout(process.cwd()),
          linkFolder(args),
          replace,
          settings,
        );
        return 0;
      case 'remove': {
        if (args[0] === undefined)
          throw new Error('usage: remove <dir> [--force]');
        removeWorktree(mainCheckout(process.cwd()), args[0], force);
        return 0;
      }
      default:
        throw new Error('usage: worktree.ts new | link | remove | guard');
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
