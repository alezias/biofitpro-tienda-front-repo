import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The site has one content width, the `page-container` utility in src/styles/base.css. A page,
 * a section, the header or the footer that sets its own page width brings back a left edge that
 * jumps from page to page, so the page folders must not hold a width class of the old kinds.
 */
const PAGE_CODE_DIRS = ['components', 'layouts', 'pages'];

const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url));

/** A page-wide max width: the large Tailwind steps and the pixel widths the site used before. */
const OWN_PAGE_WIDTH =
  /(?<![\w-])max-w-(?:6xl|7xl|screen-[a-z0-9]+|\[(?:1152|1216|1280)px\])(?![\w-])/g;

function astroFiles(): string[] {
  return PAGE_CODE_DIRS.flatMap((dir) =>
    readdirSync(join(SRC_DIR, dir), { encoding: 'utf8', recursive: true })
      .filter((name) => extname(name) === '.astro')
      .map((name) => join(dir, name).replaceAll('\\', '/')),
  );
}

describe('own page width classes', () => {
  it.each([
    ['max-w-6xl', true],
    ['max-w-7xl', true],
    ['max-w-screen-xl', true],
    ['max-w-[1216px]', true],
    ['max-w-[1280px]', true],
    ['max-w-[1152px]', true],
    ['max-w-[560px]', false],
    ['max-w-2xl', false],
    ['max-w-sm', false],
    ['max-w-66xl', false],
    ['xmax-w-6xl', false],
    ['max-w-6xl-x', false],
  ])('%s is matched: %s', (source, matched) => {
    expect(source.match(OWN_PAGE_WIDTH)?.length ?? 0).toBe(matched ? 1 : 0);
  });

  it('reads the files of the page folders', () => {
    const files = astroFiles();
    expect(files).toContain('layouts/Layout.astro');
    expect(files).toContain('components/site/Header.astro');
    expect(files).toContain('pages/index.astro');
  });

  it('finds none in the page folders', () => {
    const found = astroFiles().flatMap((file) =>
      readFileSync(join(SRC_DIR, file), 'utf8')
        .split('\n')
        .flatMap((text, index) =>
          (text.match(OWN_PAGE_WIDTH) ?? []).map(
            (match) => `src/${file}:${index + 1} ${match}`,
          ),
        ),
    );
    expect(found).toEqual([]);
  });

  it('defines the shared container once, with the gutters from the brief', () => {
    const theme = readFileSync(join(SRC_DIR, 'styles/theme.css'), 'utf8');
    const css = readFileSync(join(SRC_DIR, 'styles/base.css'), 'utf8');
    expect(theme).toContain('--container-page: 76rem;');
    expect(css.match(/@utility page-container \{/g)).toHaveLength(1);
    expect(css).toContain('--page-gutter: calc(var(--spacing) * 4);');
    expect(css).toContain('--page-gutter: calc(var(--spacing) * 6);');
    expect(css.match(/@utility page-bleed \{/g)).toHaveLength(1);
  });
});
