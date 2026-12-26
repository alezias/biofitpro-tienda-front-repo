// `npm run build:demo`: builds the demo store, the same code with the files of demo/ put over it. The site is
// copied to a temporary folder outside the repository, so the working copy keeps its own content, and the built
// site is left in demo/dist only when it passes the checks of lib/demo-checks.ts.
//
// The temporary copy installs its own packages (production ones only). Linking node_modules from here would let
// the cleanup delete through the link, and a copy inside a git-ignored folder of the repository would get no
// styles, because Tailwind skips what git ignores.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  type Dirent,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkDemoSite, readDemoSite } from './lib/demo-checks.ts';

/** The demo's address: canonical links and the sitemap are built from it. */
export const DEMO_SITE_URL = 'https://madrugal.zirqi.com';

/** The files of the site, besides src/ and public/, that a build reads. */
const ROOT_FILES = [
  '.gitignore',
  'astro.config.mjs',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
];

/** The folders of the site that the demo replaces whole: none of the store's own content reaches it. */
const REPLACED = ['src/content', 'src/assets'];

const PICTURES = ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.svg'];

/** What demo/ may hold: folders with the file types each takes, and single files. */
const FOLDERS: readonly { prefix: string; types: readonly string[] }[] = [
  { prefix: 'src/content/', types: ['.md', '.yaml', '.yml', '.json'] },
  { prefix: 'src/assets/', types: [...PICTURES, '.md'] },
  { prefix: 'public/', types: [...PICTURES, '.ico', '.woff2', '.txt'] },
];
const FILES: readonly string[] = [
  'wrangler.jsonc',
  'src/data/settings/sku.json',
  'src/styles/theme.css',
  'src/lib/seo/brand.ts',
];

/** The Worker's own settings stay in demo/; they are not part of the site. */
const NOT_COPIED = 'wrangler.jsonc';

/** Folders at the root of demo/ that a build or a deploy creates. */
const GENERATED = new Set(['dist', '.wrangler', 'node_modules']);

/** True when demo/ may hold this file (a path under demo/, with forward slashes). */
export function isAllowedDemoFile(path: string): boolean {
  if (FILES.includes(path)) return true;
  return FOLDERS.some(
    ({ prefix, types }) =>
      path.startsWith(prefix) &&
      types.some((type) => path.toLowerCase().endsWith(type)),
  );
}

/**
 * The files of demo/, as paths under it. Throws when one is not allowed (a component, a page, a link), or when
 * the demo has no content or no pictures of its own to put in place of the store's.
 */
export function demoFiles(demoDir: string): string[] {
  const files: string[] = [];
  const refused: string[] = [];
  const walk = (dir: string): void => {
    const entries: Dirent[] = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(dir, entry.name);
      const path = relative(demoDir, full).split(sep).join('/');
      if (entry.name === '.DS_Store' || GENERATED.has(path)) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && isAllowedDemoFile(path)) files.push(path);
      else refused.push(path);
    }
  };
  walk(demoDir);
  if (refused.length > 0) {
    throw new Error(
      [
        'demo/ holds files the demo build does not take:',
        ...refused.sort().map((path) => `  demo/${path}`),
        `demo/ may hold only ${[...FOLDERS.map((f) => `${f.prefix} (${f.types.join(' ')})`), ...FILES].join(', ')}.`,
        'Code, components and pages belong in src/, where the store and the demo share them.',
      ].join('\n'),
    );
  }
  for (const folder of REPLACED) {
    if (!files.some((path) => path.startsWith(`${folder}/`))) {
      throw new Error(
        `demo/${folder}/ is empty or missing: the demo replaces ${folder}/ whole, so it needs its own.`,
      );
    }
  }
  return files.sort();
}

/** Writes into `target` the site of `root` with its demo/ files put over it. */
export function assembleDemo(root: string, target: string): void {
  const demoDir = join(root, 'demo');
  const files = demoFiles(demoDir);
  const replaced = REPLACED.map((folder) => join(root, folder));
  mkdirSync(target, { recursive: true });
  for (const file of ROOT_FILES) {
    copyFileSync(join(root, file), join(target, file));
  }
  for (const folder of ['src', 'public']) {
    cpSync(join(root, folder), join(target, folder), {
      recursive: true,
      filter: (source) => !replaced.includes(resolve(source)),
    });
  }
  for (const file of files) {
    if (file === NOT_COPIED) continue;
    mkdirSync(dirname(join(target, file)), { recursive: true });
    copyFileSync(join(demoDir, file), join(target, file));
  }
}

/**
 * The environment of the demo's build. A branch other than the production one makes it a preview: hidden from
 * search engines, analytics off, orders to the test number. The catalog is always the demo's own files.
 */
export function demoEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...env,
    WORKERS_CI_BRANCH: 'demo',
    SITE_URL: DEMO_SITE_URL,
    COMMERCE_PROVIDER: 'content',
    CHECKOUT_PROVIDER: 'whatsapp',
  };
}

/** Runs one command of the build in the copy, and throws when it fails. */
export type Run = (
  command: string,
  cwd: string,
  env: NodeJS.ProcessEnv,
) => void;

const runInShell: Run = (command, cwd, env) => {
  const { status } = spawnSync(command, {
    cwd,
    env,
    stdio: 'inherit',
    shell: true,
  });
  if (status !== 0) throw new Error(`"${command}" failed (exit ${status}).`);
};

/**
 * Builds the demo of the site at `root` into its demo/dist. A failed build or check leaves no demo/dist, so an
 * older one is never deployed in its place.
 */
export function buildDemo(root: string, run: Run = runInShell): void {
  const out = join(root, 'demo', 'dist');
  rmSync(out, { recursive: true, force: true });
  // The long form of the path: Vite does not match Windows' short names (NAME~1) with the long ones.
  const work = mkdtempSync(join(realpathSync.native(tmpdir()), 'demo-build-'));
  try {
    assembleDemo(root, work);
    const env = demoEnv(process.env);
    run('npm ci --omit=dev --prefer-offline --no-audit --no-fund', work, env);
    run('npm run build', work, env);
    const built = join(work, 'dist');
    const problems = checkDemoSite(readDemoSite(root, built));
    if (problems.length > 0) {
      throw new Error(
        ['The built demo fails its checks:', ...problems].join('\n  '),
      );
    }
    cpSync(built, out, { recursive: true });
    console.log(`Demo built and checked: ${out}`);
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5 });
  }
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    buildDemo(resolve(import.meta.dirname, '..'));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
