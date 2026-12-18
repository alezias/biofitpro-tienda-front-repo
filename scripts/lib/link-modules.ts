// Builds a worktree's node_modules from junctions to the main checkout's.
// Third-party packages are shared, nothing is copied or installed. Workspace packages
// (links in main that point into main) become junctions to the worktree's own folders, so
// a worktree imports its own source. Junctions need no admin rights or Developer Mode on Windows.
// pnpm: the virtual store (node_modules/.pnpm) is shared as one junction, and the top-level entries, which are links
// into it, are re-pointed through the worktree's own .pnpm junction.
import {
  copyFileSync,
  existsSync,
  globSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';

export const MARKER = '.worktree-linked';

const LINK_TYPE = process.platform === 'win32' ? 'junction' : 'dir';

export interface LinkSummary {
  // Junctions created by this call (0 when everything was already in place).
  linked: number;
  // Files copied (the .bin shims).
  copied: number;
}

function isInside(path: string, dir: string): boolean {
  const rel = relative(dir, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

// Removes one link. Callers pass this as the default for `unlink` parameters, so tests can replace it.
export type Unlink = (path: string) => void;

// Removes a link itself. A junction is a directory on Windows, so it needs rmdir; nothing is followed.
export function unlinkLink(path: string): void {
  if (process.platform === 'win32') rmdirSync(path);
  else unlinkSync(path);
}

function junction(target: string, path: string, summary: LinkSummary): void {
  if (existsSync(path) || isLink(path)) {
    if (!isLink(path))
      throw new Error(
        `${path} is a real folder, not a link; refusing to replace it`,
      );
    if (realpathSync(path) === realpathSync(target)) return;
    unlinkLink(path);
  }
  symlinkSync(target, path, LINK_TYPE);
  summary.linked += 1;
}

function isLink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

function linkLevel(
  src: string,
  dst: string,
  mainReal: string,
  worktreeRoot: string,
  summary: LinkSummary,
): void {
  for (const name of readdirSync(src)) {
    // pnpm's virtual store is shared whole; the links next to it point into it.
    if (name === '.pnpm') {
      junction(join(src, name), join(dst, name), summary);
      continue;
    }
    // Caches and tool state (.vite, .vitest) stay per worktree; .bin is copied below.
    if (name.startsWith('.') && name !== '.bin') continue;
    const from = join(src, name);
    const to = join(dst, name);
    const info = lstatSync(from);

    if (info.isSymbolicLink()) {
      const target = realpathSync(from);
      const shared = isInside(target, mainReal)
        ? join(worktreeRoot, relative(mainReal, target))
        : target;
      junction(shared, to, summary);
      continue;
    }
    if (name === '.bin') {
      mkdirSync(to, { recursive: true });
      for (const shim of readdirSync(from)) {
        const entry = join(from, shim);
        // POSIX bins are symlinks with relative targets; a copy would break their require paths.
        if (process.platform !== 'win32' && lstatSync(entry).isSymbolicLink()) {
          symlinkSync(readlinkSync(entry), join(to, shim));
        } else {
          copyFileSync(entry, join(to, shim));
        }
        summary.copied += 1;
      }
      continue;
    }
    if (info.isDirectory() && name.startsWith('@')) {
      mkdirSync(to, { recursive: true });
      linkLevel(from, to, mainReal, worktreeRoot, summary);
      continue;
    }
    if (info.isDirectory()) {
      junction(from, to, summary);
      continue;
    }
    copyFileSync(from, to);
    summary.copied += 1;
  }
}

// Builds worktreeRoot/node_modules from mainRoot/node_modules. Safe to run again: links already
// in place are left alone. Refuses a node_modules that is not one of ours (no marker), so a real
// install is never mixed with junctions.
export function linkModules(
  mainRoot: string,
  worktreeRoot: string,
): LinkSummary {
  const mainReal = realpathSync(mainRoot);
  const src = join(mainReal, 'node_modules');
  const dst = join(worktreeRoot, 'node_modules');
  if (existsSync(dst) && !existsSync(join(dst, MARKER))) {
    throw new Error(
      `${dst} exists and is not a linked folder; remove it or use --own-install`,
    );
  }
  mkdirSync(dst, { recursive: true });
  const summary: LinkSummary = { linked: 0, copied: 0 };
  linkLevel(src, dst, mainReal, worktreeRoot, summary);
  writeFileSync(join(dst, MARKER), 'linked by scripts/worktree.ts\n');
  return summary;
}

// Removes worktreeRoot/node_modules. Links are removed as links and never followed, so the main
// checkout's packages are untouched. A node_modules that is itself one link is removed as it is.
// A real folder is removed only when it carries the MARKER: any other folder is someone's own install,
// and it is refused before anything is deleted. Returns the number of entries removed.
export function removeLinkedModules(
  worktreeRoot: string,
  unlink: Unlink = unlinkLink,
): number {
  const dst = join(worktreeRoot, 'node_modules');
  if (isLink(dst)) {
    unlink(dst);
    return 1;
  }
  if (!existsSync(dst)) return 0;
  if (!existsSync(join(dst, MARKER))) {
    throw new Error(
      `${dst} is not a linked folder (no ${MARKER} marker); refusing to delete it`,
    );
  }
  let removed = 0;
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      removed += 1;
      if (isLink(path)) unlink(path);
      else if (lstatSync(path).isDirectory()) {
        walk(path);
        rmdirSync(path);
      } else unlinkSync(path);
    }
  };
  walk(dst);
  rmdirSync(dst);
  return removed + 1;
}

// True for a real node_modules without the marker: an install made by hand or by `new --own-install`, which
// linkModules never made. It holds no link of ours, so removing its worktree leaves the check to findLinks.
export function isOwnInstall(worktreeRoot: string): boolean {
  const dst = join(worktreeRoot, 'node_modules');
  return existsSync(dst) && !isLink(dst) && !existsSync(join(dst, MARKER));
}

// Every junction and symlink under root, found without following any of them: the walk does not
// enter a link, so a link's target (the main checkout, say) is never read. Returns the link paths.
export function findLinks(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (isLink(path)) found.push(path);
      else if (lstatSync(path).isDirectory()) walk(path);
    }
  };
  walk(root);
  return found;
}

// The private internal record is cloned to <main>/internal (git-ignored). A worktree gets a junction
// to it, so a builder can read an `internal/...` path from a brief. Returns true when a link was made.
// Nothing happens when main has no internal folder (an outside contributor's checkout).
export function linkInternal(mainRoot: string, worktreeRoot: string): boolean {
  const src = join(mainRoot, 'internal');
  const dst = join(worktreeRoot, 'internal');
  if (!existsSync(src)) return false;
  if (existsSync(dst) || isLink(dst)) {
    if (!isLink(dst))
      throw new Error(
        `${dst} is a real folder, not a link; refusing to replace it`,
      );
    // A dangling link (its target is gone) cannot be resolved: replace it.
    let current: string | undefined;
    try {
      current = realpathSync(dst);
    } catch {
      current = undefined;
    }
    if (current === realpathSync(src)) return false;
    unlinkLink(dst);
  }
  symlinkSync(realpathSync(src), dst, LINK_TYPE);
  return true;
}

// Removes the worktree's internal link, never the folder it points at. A real folder is left alone.
export function removeInternalLink(worktreeRoot: string): boolean {
  const dst = join(worktreeRoot, 'internal');
  if (!isLink(dst)) return false;
  unlinkLink(dst);
  return true;
}

// True when the worktree has its own real internal folder (not a link). Removing the worktree would delete it.
export function hasRealInternal(worktreeRoot: string): boolean {
  const dst = join(worktreeRoot, 'internal');
  return existsSync(dst) && !isLink(dst);
}

// The workspace package folders, repo-relative: package.json `workspaces` (a list, or { packages }) for npm, and the
// `packages:` list of pnpm-workspace.yaml for pnpm. Globs such as packages/* are expanded against the main checkout.
export function workspaceDirs(mainRoot: string): string[] {
  const patterns: string[] = [];
  const manifest = JSON.parse(
    readFileSync(join(mainRoot, 'package.json'), 'utf8'),
  ) as { workspaces?: string[] | { packages?: string[] } };
  const declared = Array.isArray(manifest.workspaces)
    ? manifest.workspaces
    : (manifest.workspaces?.packages ?? []);
  patterns.push(...declared);
  const pnpmFile = join(mainRoot, 'pnpm-workspace.yaml');
  if (existsSync(pnpmFile)) {
    let inPackages = false;
    for (const line of readFileSync(pnpmFile, 'utf8').split(/\r?\n/)) {
      if (/^packages:\s*$/.test(line)) inPackages = true;
      else if (/^\S/.test(line)) inPackages = false;
      else if (inPackages) {
        const item = /^\s*-\s*['"]?([^'"#]+?)['"]?\s*(?:#.*)?$/.exec(line);
        if (item?.[1] && !item[1].startsWith('!')) patterns.push(item[1]);
      }
    }
  }
  const dirs = new Set<string>();
  for (const pattern of patterns) {
    for (const found of globSync(pattern, { cwd: mainRoot })) {
      const dir = found.replaceAll('\\', '/');
      if (existsSync(join(mainRoot, dir, 'package.json'))) dirs.add(dir);
    }
  }
  return [...dirs].sort();
}

// Links the node_modules of every workspace package that has one in the main checkout. The root is done by linkModules.
export function linkWorkspaces(
  mainRoot: string,
  worktreeRoot: string,
): LinkSummary {
  const total: LinkSummary = { linked: 0, copied: 0 };
  for (const dir of workspaceDirs(mainRoot)) {
    if (!existsSync(join(mainRoot, dir, 'node_modules'))) continue;
    if (!existsSync(join(worktreeRoot, dir))) continue;
    const summary = linkModules(join(mainRoot, dir), join(worktreeRoot, dir));
    total.linked += summary.linked;
    total.copied += summary.copied;
  }
  return total;
}
