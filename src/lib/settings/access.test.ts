import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** The src folder, with its trailing separator. */
const SRC = fileURLToPath(new URL('../../', import.meta.url));

/** The one module that reads the settings collection. Its path under src/, with forward slashes. */
const READER = 'lib/settings/index.ts';

/** A module specifier in an import, a dynamic import or a re-export. Group 1 is the specifier. */
const IMPORT = /(?:\bfrom|\bimport\s*\(|^\s*import)\s*['"]([^'"]+)['"]/gm;

/** A read of the settings collection by name. */
const SETTINGS_READ = /\bget(?:Entry|Collection)\(\s*['"]settings['"]/;

/** Whether a path under src/ is a settings or shell-copy file. Only the collection reaches them. */
function isSettingsFile(target: string): boolean {
  return (
    target.startsWith('content/settings/') ||
    target.startsWith('data/settings/') ||
    target.startsWith('data/components/')
  );
}

/** sku.json is a build-time data file: only the content config and the commerce modules import it. */
function mayImportSku(file: string): boolean {
  return file === 'content.config.ts' || file.startsWith('lib/commerce/');
}

/** The problems one module has, as sentences. `file` is its path under src/, with forward slashes. */
function problemsIn(file: string, source: string): string[] {
  const problems: string[] = [];
  for (const match of source.matchAll(IMPORT)) {
    const specifier = match[1] ?? '';
    if (!specifier.startsWith('.')) continue;
    const target = relative(SRC, join(SRC, dirname(file), specifier))
      .split(sep)
      .join('/');
    const isSku = target === 'data/settings/sku.json';
    if (isSettingsFile(target) && !(isSku && mayImportSku(file))) {
      problems.push(`${file} imports ${target}`);
    }
  }
  if (SETTINGS_READ.test(source) && file !== READER) {
    problems.push(`${file} reads the settings collection`);
  }
  return problems;
}

/** Every module under src/ as a path with forward slashes, except this test. */
function sourceFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory())
      return sourceFiles(join(dir, entry.name), `${path}/`);
    if (path === 'lib/settings/access.test.ts') return [];
    return /\.(?:ts|tsx|astro|js|mjs)$/.test(entry.name) ? [path] : [];
  });
}

describe('settings files reach code through the collection only', () => {
  it('no module under src imports a settings or shell-copy file', () => {
    const problems = sourceFiles(SRC).flatMap((file) =>
      problemsIn(file, readFileSync(join(SRC, file), 'utf8')),
    );
    expect(problems).toEqual([]);
  });

  it('flags a component that imports a settings file', () => {
    expect(
      problemsIn(
        'components/site/Header.astro',
        "import header from '../../content/settings/header.yaml';",
      ),
    ).toEqual([
      'components/site/Header.astro imports content/settings/header.yaml',
    ]);
  });

  it('flags a retired shell-copy file', () => {
    expect(
      problemsIn(
        'constants/components.ts',
        "import cart from '../data/components/cart.json';",
      ),
    ).toEqual(['constants/components.ts imports data/components/cart.json']);
  });

  it('flags a dynamic import of a settings file', () => {
    expect(
      problemsIn(
        'lib/x.ts',
        "const s = await import('../data/settings/store.json');",
      ),
    ).toEqual(['lib/x.ts imports data/settings/store.json']);
  });

  it('allows sku.json from the content config and the commerce modules', () => {
    expect(
      problemsIn(
        'content.config.ts',
        "import sku from './data/settings/sku.json';",
      ),
    ).toEqual([]);
    expect(
      problemsIn(
        'lib/commerce/sku.test.ts',
        "import sku from '../../data/settings/sku.json';",
      ),
    ).toEqual([]);
  });

  it('flags sku.json imported from a component', () => {
    expect(
      problemsIn(
        'components/Foo.astro',
        "import sku from '../data/settings/sku.json';",
      ),
    ).toEqual(['components/Foo.astro imports data/settings/sku.json']);
  });

  it('flags a read of the settings collection outside the reader', () => {
    expect(
      problemsIn(
        'lib/x.ts',
        "const entry = await getEntry('settings', 'store');",
      ),
    ).toEqual(['lib/x.ts reads the settings collection']);
  });

  it('lets the reader read the collection, and ignores packages and aliases', () => {
    expect(
      problemsIn(READER, "const e = await getEntry('settings', kind);"),
    ).toEqual([]);
    expect(
      problemsIn('lib/x.ts', "import { getEntry } from 'astro:content';"),
    ).toEqual([]);
  });
});
