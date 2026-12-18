import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findColorLiterals } from './color-literals';

/**
 * The folders of page code, which take their colors from the theme tokens only. The theme file is
 * in src/styles, outside these folders, so it may hold the literals.
 */
const PAGE_CODE_DIRS = ['components', 'layouts', 'pages'];

const SCANNED_EXTENSIONS = new Set([
  '.astro',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.css',
]);

const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url));

/** The text files of the page folders, as paths relative to src/ with forward slashes. */
function pageCodeFiles(): string[] {
  return PAGE_CODE_DIRS.flatMap((dir) =>
    readdirSync(join(SRC_DIR, dir), { encoding: 'utf8', recursive: true })
      .filter((name) => SCANNED_EXTENSIONS.has(extname(name)))
      .map((name) => join(dir, name).replaceAll('\\', '/')),
  );
}

/** Every color literal in the page folders, as "src/<file>:<line> <literal>". */
function colorLiteralsInPageCode(): string[] {
  return pageCodeFiles().flatMap((file) =>
    findColorLiterals(readFileSync(join(SRC_DIR, file), 'utf8')).map(
      ({ line, literal }) => `src/${file}:${line} ${literal}`,
    ),
  );
}

describe('findColorLiterals', () => {
  it.each([
    ['#fff', '#fff'],
    ['#FFF', '#FFF'],
    ['#477029', '#477029'],
    ['color: #1C2419;', '#1C2419'],
    ['rgb(0 0 0)', 'rgb('],
    ['rgba(28, 36, 25, 0.06)', 'rgba('],
    ['hsl(120 40% 30%)', 'hsl('],
    ['hsla(120 40% 30% / 0.5)', 'hsla('],
    ['oklch(0.5 0.1 120)', 'oklch('],
    ['bg-[#477029]', '[#477029]'],
    ['text-[#fff]/50', '[#fff]'],
    ['shadow-[0_0_0_1px_#fff]', '#fff'],
    ['border-[1px_solid_#fff]', '#fff'],
    ['border-[1px_solid_#fff_dashed]', '#fff'],
    ['shadow-[0_1px_2px_#0000001a]', '#0000001a'],
    ['color: #ffffffaa;', '#ffffffaa'],
    ['color: #ffff;', '#ffff'],
    ['color (1 2 3)', 'color ('],
    ['rgb (0 0 0)', 'rgb ('],
    ['color-mix(in srgb, red 50%, blue)', 'color-mix('],
    ['drop-shadow-[0_18px_14px_rgba(1,2,3,0.2)]', 'rgba('],
    ['shadow-[0_0_0_1px_hsl(1_2%_3%)]', 'hsl('],
    ['[--glow:oklch(0.5_0.1_120)]', 'oklch('],
    ['bg-(--x)/[rgb(1,2,3)]', 'rgb('],
  ])('finds the literal in %s', (source, literal) => {
    expect(findColorLiterals(source)).toEqual([{ line: 1, literal }]);
  });

  it.each([
    ['#ffff1'],
    ['#fffffff'],
    ['#ggg'],
    ['&#160;'],
    ['href="#add-to-cart"'],
    ['href="#main"'],
    ['tab(1)'],
    ['font-[Fraunces]'],
    ['bg-primary-soft'],
    ['abc#fff'],
    ['background(1)'],
    ['xrgb(1, 2, 3)'],
    ['torgba(1, 2, 3)'],
    ['tab2lab(1)'],
    ['#fffffffff'],
  ])('does not match %s', (source) => {
    expect(findColorLiterals(source)).toEqual([]);
  });

  it('reports every literal with its line, in reading order', () => {
    const source = [
      '.a { color: #fff; }',
      '.b { color: #ink }',
      '.c { box-shadow: rgba(0,0,0,.1), 0 #000 }',
    ].join('\n');
    expect(findColorLiterals(source)).toEqual([
      { line: 1, literal: '#fff' },
      { line: 3, literal: 'rgba(' },
      { line: 3, literal: '#000' },
    ]);
  });

  it('numbers the lines of a CRLF text from 1', () => {
    expect(findColorLiterals('#fff\r\nrgb(')).toEqual([
      { line: 1, literal: '#fff' },
      { line: 2, literal: 'rgb(' },
    ]);
  });
});

describe('color literals in page code', () => {
  it('reads the files of the page folders', () => {
    const files = pageCodeFiles();
    expect(files).toContain('layouts/Layout.astro');
    expect(files).toContain('components/site/Header.astro');
    expect(files).toContain('pages/index.astro');
  });

  it('finds none outside the theme file', () => {
    expect(colorLiteralsInPageCode()).toEqual([]);
  });
});
