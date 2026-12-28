import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  assembleDemo,
  buildDemo,
  demoEnv,
  demoFiles,
  isAllowedDemoFile,
  type Run,
} from './build-demo.ts';

let root = '';

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'demo-test-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function write(path: string, text = path): void {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
}

/** A small store with a demo over it. */
function makeSite(): void {
  for (const file of [
    '.gitignore',
    'astro.config.mjs',
    'package.json',
    'package-lock.json',
    'tsconfig.json',
    'public/favicon.ico',
    'public/fonts/a.woff2',
    'src/pages/index.astro',
    'src/styles/theme.css',
    'src/content/products/store-only.md',
    'src/assets/site/store-only.png',
    'demo/wrangler.jsonc',
    'demo/public/favicon.ico',
    'demo/src/content/products/coffee.md',
    'demo/src/assets/site/logo.png',
  ]) {
    write(file);
  }
}

describe('isAllowedDemoFile', () => {
  it.each([
    'wrangler.jsonc',
    'src/content/settings/store.yaml',
    'src/content/products/coffee.md',
    'src/assets/products/coffee.webp',
    'src/assets/site/Logo.PNG',
    'src/data/settings/sku.json',
    'src/styles/theme.css',
    'src/assets/site/logo-dark.png',
    'public/favicon.ico',
  ])('takes %s', (path) => {
    expect(isAllowedDemoFile(path)).toBe(true);
  });

  it.each([
    'src/components/Header.astro',
    'src/lib/seo/brand.ts',
    'src/pages/index.astro',
    'src/content/Header.astro',
    'src/assets/script.ts',
    'public/script.js',
    'src/styles/base.css',
    'src/lib/seo/preview.ts',
    'src/content.config.ts',
    'astro.config.mjs',
    'package.json',
    'wrangler.json',
  ])('refuses %s', (path) => {
    expect(isAllowedDemoFile(path)).toBe(false);
  });
});

describe('demoFiles', () => {
  it('lists the files, leaving out what a build or a deploy creates', () => {
    makeSite();
    write('demo/dist/index.html');
    write('demo/.wrangler/state.json');
    write('demo/node_modules/x/index.js');
    write('demo/public/.DS_Store');
    expect(demoFiles(join(root, 'demo'))).toEqual([
      'public/favicon.ico',
      'src/assets/site/logo.png',
      'src/content/products/coffee.md',
      'wrangler.jsonc',
    ]);
  });

  it('names a component and says why it stops the build', () => {
    makeSite();
    write('demo/src/components/Hero.astro');
    expect(() => demoFiles(join(root, 'demo'))).toThrow(
      /does not take:\n {2}demo\/src\/components\/Hero\.astro\n/,
    );
  });

  it.each(['src/content', 'src/assets'])(
    'stops when the demo has no %s of its own',
    (folder) => {
      makeSite();
      rmSync(join(root, 'demo', folder), { recursive: true });
      expect(() => demoFiles(join(root, 'demo'))).toThrow(
        `demo/${folder}/ is empty or missing`,
      );
    },
  );

  it('accepts the demo of this repository', () => {
    const demo = resolve(import.meta.dirname, '../demo');
    expect(demoFiles(demo)).toContain('src/content/settings/store.yaml');
  });
});

describe('assembleDemo', () => {
  it('replaces content and assets whole, and puts the rest over the store', () => {
    makeSite();
    write('demo/src/styles/theme.css', 'demo theme');
    const target = join(root, 'copy');
    assembleDemo(root, target);
    const has = (path: string) => existsSync(join(target, path));
    expect(has('src/content/products/store-only.md')).toBe(false);
    expect(has('src/assets/site/store-only.png')).toBe(false);
    expect(has('src/content/products/coffee.md')).toBe(true);
    expect(has('src/assets/site/logo.png')).toBe(true);
    expect(has('src/pages/index.astro')).toBe(true);
    expect(has('public/fonts/a.woff2')).toBe(true);
    expect(has('package-lock.json')).toBe(true);
    expect(has('wrangler.jsonc')).toBe(false);
    expect(readFileSync(join(target, 'public/favicon.ico'), 'utf8')).toBe(
      'demo/public/favicon.ico',
    );
    expect(readFileSync(join(target, 'src/styles/theme.css'), 'utf8')).toBe(
      'demo theme',
    );
    // The working copy keeps its own.
    expect(readFileSync(join(root, 'src/styles/theme.css'), 'utf8')).toBe(
      'src/styles/theme.css',
    );
  });
});

describe('demoEnv', () => {
  it('builds a preview of the demo catalog, whatever the machine says', () => {
    expect(
      demoEnv({
        WORKERS_CI_BRANCH: 'main',
        SITE_URL: 'https://store.example',
        COMMERCE_PROVIDER: 'shopify',
        CHECKOUT_PROVIDER: 'shopify',
        KEPT: 'yes',
      }),
    ).toEqual({
      WORKERS_CI_BRANCH: 'demo',
      SITE_URL: 'https://madrugal.zirqi.com',
      COMMERCE_PROVIDER: 'content',
      CHECKOUT_PROVIDER: 'whatsapp',
      KEPT: 'yes',
    });
  });
});

describe('buildDemo', () => {
  it('leaves no demo/dist when the build fails, not even an older one', () => {
    makeSite();
    write('demo/dist/old.html');
    const commands: string[] = [];
    let work = '';
    const run: Run = (command, cwd) => {
      commands.push(command);
      work = cwd;
      if (command === 'npm run build') throw new Error('build failed');
    };
    expect(() => buildDemo(root, run)).toThrow('build failed');
    expect(commands).toEqual([
      'npm ci --omit=dev --prefer-offline --no-audit --no-fund',
      'npm run build',
    ]);
    expect(existsSync(join(root, 'demo/dist'))).toBe(false);
    expect(existsSync(work)).toBe(false);
  });

  it('refuses a built site that fails the checks', () => {
    makeSite();
    write('src/content/settings/store.yaml', 'phone: "593900000001"\n');
    write('src/content/settings/whatsapp.yaml', 'phone: ""\n');
    const run: Run = (command, cwd) => {
      if (command !== 'npm run build') return;
      mkdirSync(join(cwd, 'dist'));
      writeFileSync(join(cwd, 'dist/index.html'), '<p>BioFitPro</p>');
    };
    expect(() => buildDemo(root, run)).toThrow(
      /The built demo fails its checks:[\s\S]*index\.html names the store/,
    );
    expect(existsSync(join(root, 'demo/dist'))).toBe(false);
  });
});
