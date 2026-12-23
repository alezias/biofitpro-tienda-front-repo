import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findTextSizeLiterals } from './text-size-literals';

/**
 * Every text file of src/ is read, except the two files of this guard: they describe the literals
 * in words and in patterns, so they hold them on purpose.
 */
const GUARD_FILES = new Set([
  'lib/ui/text-size-literals.ts',
  'lib/ui/text-size-literals.test.ts',
]);

const SCANNED_EXTENSIONS = new Set([
  '.astro',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.css',
]);

const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url));

/** The text files of src/, as paths relative to src/ with forward slashes. */
function sourceFiles(): string[] {
  return readdirSync(SRC_DIR, { encoding: 'utf8', recursive: true })
    .map((name) => name.replaceAll('\\', '/'))
    .filter(
      (name) => SCANNED_EXTENSIONS.has(extname(name)) && !GUARD_FILES.has(name),
    );
}

/** Every text size literal in src/, as "src/<file>:<line> <literal>". */
function textSizeLiteralsInSrc(): string[] {
  return sourceFiles().flatMap((file) =>
    findTextSizeLiterals(readFileSync(join(SRC_DIR, file), 'utf8')).map(
      ({ line, literal }) => `src/${file}:${line} ${literal}`,
    ),
  );
}

describe('findTextSizeLiterals', () => {
  it.each([
    ['text-[13px]', 'text-[13px]'],
    ['md:text-[40px]', 'text-[40px]'],
    ['text-[1.125rem]', 'text-[1.125rem]'],
    ['text-[.8125rem]', 'text-[.8125rem]'],
    ['text-[clamp(32px,4.5vw,48px)]', 'text-[clamp(32px,4.5vw,48px)]'],
    ['text-[calc(1rem+1px)]', 'text-[calc(1rem+1px)]'],
    ['text-xs', 'text-xs'],
    ['text-sm font-bold', 'text-sm'],
    ['md:text-base', 'text-base'],
    ['text-lg', 'text-lg'],
    ['text-2xl', 'text-2xl'],
    ['text-4xl', 'text-4xl'],
    ['font-size: 13px;', 'font-size'],
    ['style="font-size: 1rem"', 'font-size'],
    ['fontSize: "13px"', 'fontSize'],
  ])('finds the literal in %s', (source, literal) => {
    expect(findTextSizeLiterals(source)).toEqual([{ line: 1, literal }]);
  });

  it.each([
    ['text-[var(--text-note)]'],
    ['text-[length:var(--x)]'],
    ['text-(--text-note)'],
    ['text-note'],
    ['text-caption'],
    ['text-h1-phone'],
    ['text-price-lg'],
    ['text-[#fff]'],
    ['my-text-sm'],
    ['text-smaller'],
    ['--text-sm: 14px;'],
    ['--text-note: 13px;'],
    ['font-size: var(--text-note)'],
    ['font-size:var(--text-label)'],
    ['font-sizes: 2'],
  ])('does not match %s', (source) => {
    expect(findTextSizeLiterals(source)).toEqual([]);
  });

  it('reports every literal with its line, in reading order', () => {
    const source = [
      '.a { font-size: 1rem }',
      '<p class="text-lead">',
      '<p class="md:text-[15px] text-sm">',
    ].join('\n');
    expect(findTextSizeLiterals(source)).toEqual([
      { line: 1, literal: 'font-size' },
      { line: 3, literal: 'text-[15px]' },
      { line: 3, literal: 'text-sm' },
    ]);
  });

  it('numbers the lines of a CRLF text from 1', () => {
    expect(findTextSizeLiterals('text-[13px]\r\ntext-sm')).toEqual([
      { line: 1, literal: 'text-[13px]' },
      { line: 2, literal: 'text-sm' },
    ]);
  });
});

describe('text size literals in src', () => {
  it('reads the files of src, the theme file included', () => {
    const files = sourceFiles();
    expect(files).toContain('components/site/Header.astro');
    expect(files).toContain('lib/ui/cart-view.ts');
    expect(files).toContain('styles/theme.css');
    expect(files).not.toContain('lib/ui/text-size-literals.ts');
  });

  it('finds none', () => {
    expect(textSizeLiteralsInSrc()).toEqual([]);
  });
});
