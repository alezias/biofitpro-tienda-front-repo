import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  MARKER,
  removeLinkedModules,
  type Unlink,
  unlinkLink,
} from './lib/link-modules.ts';
import {
  guardLinked,
  linkFolder,
  linkWorktree,
  lockfileMismatch,
  newWorktree,
  removeWorktree,
} from './worktree.ts';

// Each test runs in its own temp folder: a real git repo with one commit on `main`, and
// a node_modules folder that the commit does not track (as in the real repo).
let root: string;
let main: string;

function git(cwd: string, args: string[]): string {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0)
    throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout.trim();
}

// The worktrees git lists for main, main included.
function listedWorktrees(): number {
  return git(main, ['worktree', 'list', '--porcelain'])
    .split('\n')
    .filter((line) => line.startsWith('worktree ')).length;
}

// Every file and link under dir, with its content (or link target), keyed by path relative to dir.
// Links are recorded, never followed. .git is left out: git writes its worktree record there.
function snapshot(dir: string, base = dir): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of readdirSync(dir)) {
    if (name === '.git') continue;
    const path = join(dir, name);
    const info = lstatSync(path);
    if (info.isSymbolicLink())
      out[relative(base, path)] = `link to ${readlinkSync(path)}`;
    else if (info.isDirectory()) Object.assign(out, snapshot(path, base));
    else out[relative(base, path)] = readFileSync(path, 'utf8');
  }
  return out;
}

// A link as npm and this script make it: a junction on Windows, a directory symlink elsewhere.
function link(target: string, path: string): void {
  symlinkSync(target, path, process.platform === 'win32' ? 'junction' : 'dir');
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'wt-test-'));
  main = join(root, 'project');
  mkdirSync(join(main, 'node_modules', 'left-pad'), { recursive: true });
  writeFileSync(
    join(main, 'node_modules', 'left-pad', 'index.js'),
    'main left-pad',
  );
  writeFileSync(join(main, 'package.json'), '{"name":"fixture"}\n');
  writeFileSync(join(main, 'package-lock.json'), '{"lockfileVersion":3}\n');
  writeFileSync(join(main, '.gitignore'), 'node_modules/\n');
  git(main, ['init', '-b', 'main']);
  // A Windows runner may set core.autocrlf=true globally: the worktree would then get CRLF copies of the
  // LF files this fixture writes, and lockfileMismatch would see a difference that is not there.
  git(main, ['config', 'core.autocrlf', 'false']);
  git(main, ['add', '-A']);
  git(main, [
    '-c',
    'user.name=fixture',
    '-c',
    'user.email=fixture@example.invalid',
    'commit',
    '-m',
    'init',
  ]);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('newWorktree and removeWorktree', () => {
  it('adds a task branch and worktree from main, linked to main packages', () => {
    const dir = newWorktree(main, '2.9z', 'demo', false);
    expect(dir).toBe(join(root, 'worktrees', '2.9z'));
    expect(git(dir, ['branch', '--show-current'])).toBe('task/2.9z-demo');
    expect(existsSync(join(dir, 'node_modules', MARKER))).toBe(true);
    expect(
      readFileSync(join(dir, 'node_modules', 'left-pad', 'index.js'), 'utf8'),
    ).toBe('main left-pad');
    expect(realpathSync(join(dir, 'node_modules', 'left-pad'))).toBe(
      realpathSync(join(main, 'node_modules', 'left-pad')),
    );
  });

  it('removes the worktree, unlinks first, and keeps the branch and main packages', () => {
    const dir = newWorktree(main, '2.9z', 'demo', false);
    removeWorktree(main, dir, false);
    expect(existsSync(dir)).toBe(false);
    expect(
      git(main, ['rev-parse', '--verify', 'refs/heads/task/2.9z-demo']).length,
    ).toBeGreaterThan(0);
    expect(
      readFileSync(join(main, 'node_modules', 'left-pad', 'index.js'), 'utf8'),
    ).toBe('main left-pad');
  });

  it('refuses a bad task id, a bad slug and an existing branch', () => {
    expect(() => newWorktree(main, 'bad', 'demo', false)).toThrow(/must match/);
    expect(() => newWorktree(main, '2.9z', 'Demo Name', false)).toThrow(
      /lowercase words/,
    );
    newWorktree(main, '2.9z', 'demo', false);
    expect(() => newWorktree(main, '2.9z', 'other', false)).toThrow(
      /already exists/,
    );
    git(main, ['branch', 'task/2.9y-demo']);
    expect(() => newWorktree(main, '2.9y', 'demo', false)).toThrow(
      /branch task\/2.9y-demo already exists/,
    );
  });

  it('refuses to remove a worktree that has its own real internal folder', () => {
    // internal/ is a separate repo here: ignored in main, so a real folder in the worktree is someone's own work.
    writeFileSync(join(main, '.git', 'info', 'exclude'), 'internal\n');
    const dir = newWorktree(main, '2.9z', 'demo', false);
    mkdirSync(join(dir, 'internal'), { recursive: true });
    writeFileSync(join(dir, 'internal', 'own.md'), 'own');
    expect(() => removeWorktree(main, dir, false)).toThrow(/real folder/);
    expect(readFileSync(join(dir, 'internal', 'own.md'), 'utf8')).toBe('own');
  });

  it('links internal into a new worktree and unlinks it on remove, keeping main', () => {
    // Like the real .gitignore: the internal folder is ignored, so a link to it is not a change.
    writeFileSync(join(main, '.git', 'info', 'exclude'), 'internal\n');
    mkdirSync(join(main, 'internal'), { recursive: true });
    writeFileSync(join(main, 'internal', 'plan.md'), 'plan');
    const dir = newWorktree(main, '2.9z', 'demo', false);
    expect(readFileSync(join(dir, 'internal', 'plan.md'), 'utf8')).toBe('plan');
    removeWorktree(main, dir, false);
    expect(existsSync(dir)).toBe(false);
    expect(readFileSync(join(main, 'internal', 'plan.md'), 'utf8')).toBe(
      'plan',
    );
  });

  it('refuses to remove a worktree with changes unless forced', () => {
    const dir = newWorktree(main, '2.9z', 'demo', false);
    writeFileSync(join(dir, 'note.txt'), 'uncommitted');
    expect(() => removeWorktree(main, dir, false)).toThrow(/has changes/);
    expect(existsSync(dir)).toBe(true);
  });
});

describe('a tracked internal folder', () => {
  it('is checked out in the worktree, not linked, and does not stop the removal', () => {
    mkdirSync(join(main, 'internal'), { recursive: true });
    writeFileSync(join(main, 'internal', 'README.md'), 'record');
    git(main, ['add', 'internal']);
    git(main, [
      '-c',
      'user.name=fixture',
      '-c',
      'user.email=fixture@example.invalid',
      'commit',
      '-m',
      'internal',
    ]);
    const dir = newWorktree(main, '2.9z', 'demo', false);
    expect(readFileSync(join(dir, 'internal', 'README.md'), 'utf8')).toBe(
      'record',
    );
    removeWorktree(main, dir, false);
    expect(existsSync(dir)).toBe(false);
    expect(existsSync(join(main, 'internal', 'README.md'))).toBe(true);
  });
});

describe('lockfileMismatch', () => {
  it('reports the lockfile when it differs from main', () => {
    const dir = join(root, 'other');
    mkdirSync(dir);
    writeFileSync(join(dir, 'package.json'), '{"name":"fixture"}\n');
    writeFileSync(
      join(dir, 'package-lock.json'),
      '{"lockfileVersion":3,"changed":true}\n',
    );
    expect(lockfileMismatch(main, dir)).toBe('package-lock.json');
    writeFileSync(join(dir, 'package-lock.json'), '{"lockfileVersion":3}\n');
    expect(lockfileMismatch(main, dir)).toBeUndefined();
  });

  it('reports package.json only when a dependency field differs; scripts do not count', () => {
    const dir = join(root, 'other');
    mkdirSync(dir);
    writeFileSync(join(dir, 'package-lock.json'), '{"lockfileVersion":3}\n');
    writeFileSync(
      join(dir, 'package.json'),
      '{"name":"fixture","scripts":{"x":"y"}}\n',
    );
    expect(lockfileMismatch(main, dir)).toBeUndefined();
    writeFileSync(
      join(dir, 'package.json'),
      '{"name":"fixture","devDependencies":{"left-pad":"1.0.0"}}\n',
    );
    expect(lockfileMismatch(main, dir)).toBe('package.json');
  });
});

describe('linkWorktree', () => {
  it('refuses a real node_modules, with or without replace', () => {
    const dir = join(root, 'wt');
    mkdirSync(join(dir, 'node_modules', 'real'), { recursive: true });
    writeFileSync(join(dir, 'node_modules', 'real', 'index.js'), 'own install');
    writeFileSync(
      join(dir, 'package.json'),
      readFileSync(join(main, 'package.json')),
    );
    writeFileSync(
      join(dir, 'package-lock.json'),
      readFileSync(join(main, 'package-lock.json')),
    );
    expect(() => linkWorktree(main, dir, false)).toThrow(
      /exists and is not a linked folder/,
    );
    expect(() => linkWorktree(main, dir, true)).toThrow(
      `${join(dir, 'node_modules')} is not a linked folder (no ${MARKER} marker); refusing to delete it`,
    );
    expect(
      readFileSync(join(dir, 'node_modules', 'real', 'index.js'), 'utf8'),
    ).toBe('own install');
  });

  it('rebuilds a linked node_modules with replace = true', () => {
    const dir = newWorktree(main, '2.9z', 'demo', false);
    linkWorktree(main, dir, true);
    expect(realpathSync(join(dir, 'node_modules', 'left-pad'))).toBe(
      realpathSync(join(main, 'node_modules', 'left-pad')),
    );
    expect(existsSync(join(dir, 'node_modules', MARKER))).toBe(true);
  });

  it('refuses the main checkout, with or without replace, and keeps its packages', () => {
    expect(() => linkWorktree(main, main, true)).toThrow(
      `${main} is the main checkout; link only works in a worktree`,
    );
    expect(() => linkWorktree(main, main, false)).toThrow(
      /is the main checkout/,
    );
    expect(
      readFileSync(join(main, 'node_modules', 'left-pad', 'index.js'), 'utf8'),
    ).toBe('main left-pad');
  });
});

describe('linkFolder', () => {
  it('requires a folder: there is no default', () => {
    expect(() => linkFolder([])).toThrow('usage: link <dir> [--replace]');
    expect(linkFolder(['wt/one', '--replace'])).toBe('wt/one');
  });
});

// A worktree as `new --own-install` leaves it: a node_modules of its own, with no marker and no link.
function ownInstallWorktree(id: string): string {
  const dir = newWorktree(main, id, 'demo', false);
  removeLinkedModules(dir);
  mkdirSync(join(dir, 'node_modules', 'own-pkg'), { recursive: true });
  writeFileSync(
    join(dir, 'node_modules', 'own-pkg', 'index.js'),
    'own install',
  );
  return dir;
}

describe('removeWorktree never deletes through a link', () => {
  it('keeps every file of main when a linked worktree is removed', () => {
    mkdirSync(join(main, 'node_modules', '@scope', 'pkg'), { recursive: true });
    writeFileSync(
      join(main, 'node_modules', '@scope', 'pkg', 'index.js'),
      'main scoped',
    );
    mkdirSync(join(main, 'src'), { recursive: true });
    writeFileSync(join(main, 'src', 'app.ts'), 'main app');
    const before = snapshot(main);
    const dir = newWorktree(main, '2.9z', 'demo', false);
    removeWorktree(main, dir, false);
    expect(existsSync(dir)).toBe(false);
    expect(listedWorktrees()).toBe(1);
    expect(snapshot(main)).toEqual(before);
  });

  it('refuses when unlinking throws partway, and leaves main and the worktree as they were', () => {
    mkdirSync(join(main, 'node_modules', '@scope', 'pkg'), { recursive: true });
    writeFileSync(
      join(main, 'node_modules', '@scope', 'pkg', 'index.js'),
      'main scoped',
    );
    const before = snapshot(main);
    const dir = newWorktree(main, '2.9z', 'demo', false);
    // The second link fails; the first one is really removed before that.
    let calls = 0;
    const failing: Unlink = (path) => {
      calls += 1;
      if (calls === 2) throw new Error('simulated: link is in use');
      unlinkLink(path);
    };
    expect(() => removeWorktree(main, dir, false, { unlink: failing })).toThrow(
      'simulated: link is in use',
    );
    expect(calls).toBe(2);
    expect(existsSync(dir)).toBe(true);
    expect(listedWorktrees()).toBe(2);
    expect(snapshot(main)).toEqual(before);
  });

  it('removes an own-install worktree with no link, without force, and keeps main', () => {
    const before = snapshot(main);
    const dir = ownInstallWorktree('2.9z');
    removeWorktree(main, dir, false);
    expect(existsSync(dir)).toBe(false);
    expect(listedWorktrees()).toBe(1);
    expect(snapshot(main)).toEqual(before);
  });

  it('refuses an own-install worktree that holds a link, and lists it', () => {
    const before = snapshot(main);
    const dir = ownInstallWorktree('2.9z');
    const inside = join(dir, 'node_modules', 'left-pad');
    link(join(main, 'node_modules', 'left-pad'), inside);
    expect(() => removeWorktree(main, dir, false)).toThrow(
      `links remain in ${dir}, so the folder is not deleted: ${inside}`,
    );
    expect(existsSync(dir)).toBe(true);
    expect(snapshot(main)).toEqual(before);
  });

  it('stops when a folder cannot be deleted, and a second remove succeeds', () => {
    const before = snapshot(main);
    const dir = ownInstallWorktree('2.9z');
    // The first delete fails before it removes anything, as a locked file would.
    let attempts = 0;
    const locked = (path: string): void => {
      attempts += 1;
      if (attempts === 1) throw new Error('simulated: file in use');
      rmSync(path, { recursive: true });
    };
    expect(() =>
      removeWorktree(main, dir, false, { deleteFolder: locked }),
    ).toThrow('simulated: file in use');
    expect(existsSync(dir)).toBe(true);
    expect(listedWorktrees()).toBe(2);
    // The second remove uses the real delete step.
    removeWorktree(main, dir, false);
    expect(attempts).toBe(1);
    expect(existsSync(dir)).toBe(false);
    expect(listedWorktrees()).toBe(1);
    expect(snapshot(main)).toEqual(before);
  });

  it('refuses to delete a folder that still holds a link outside node_modules, even with force', () => {
    mkdirSync(join(main, 'src'), { recursive: true });
    writeFileSync(join(main, 'src', 'app.ts'), 'main app');
    const before = snapshot(main);
    const dir = newWorktree(main, '2.9z', 'demo', false);
    link(join(main, 'src'), join(dir, 'shared-src'));
    expect(() => removeWorktree(main, dir, true)).toThrow(
      `links remain in ${dir}, so the folder is not deleted: ${join(dir, 'shared-src')}`,
    );
    expect(readFileSync(join(dir, 'shared-src', 'app.ts'), 'utf8')).toBe(
      'main app',
    );
    expect(existsSync(dir)).toBe(true);
    expect(snapshot(main)).toEqual(before);
  });

  it('refuses the main checkout and any folder git does not list as a worktree', () => {
    const before = snapshot(main);
    expect(() => removeWorktree(main, main, true)).toThrow(
      `${main} is the main checkout; remove never deletes it`,
    );
    const elsewhere = join(root, 'elsewhere');
    mkdirSync(elsewhere);
    writeFileSync(join(elsewhere, 'keep.txt'), 'keep');
    expect(() => removeWorktree(main, elsewhere, true)).toThrow(
      `${elsewhere} is not a linked worktree of this checkout; remove refuses to delete it`,
    );
    expect(readFileSync(join(elsewhere, 'keep.txt'), 'utf8')).toBe('keep');
    expect(snapshot(main)).toEqual(before);
  });
});

describe('guardLinked', () => {
  it('exits 1 in a linked folder and 0 elsewhere', () => {
    const dir = join(root, 'linked');
    mkdirSync(join(dir, 'node_modules'), { recursive: true });
    expect(guardLinked(dir)).toBe(0);
    writeFileSync(join(dir, 'node_modules', MARKER), 'marker');
    expect(guardLinked(dir)).toBe(1);
  });
});
