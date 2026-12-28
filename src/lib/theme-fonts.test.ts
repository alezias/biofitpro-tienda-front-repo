import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { tokenIn } from './seo/brand';
import { themeFontFile } from './theme-fonts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

describe('themeFontFile', () => {
  it('names the two files the pages preload', () => {
    expect(themeFontFile('body')).toBe('/fonts/Manrope-Latin-Variable.woff2');
    expect(themeFontFile('heading')).toBe('/fonts/Fraunces-SemiBold.woff2');
  });

  // A preload of a file that no @font-face declares would download a font the page never uses.
  it.each(['src/styles/theme.css', 'demo/src/styles/theme.css'])(
    'preloads only files that %s declares and public/ holds',
    (theme) => {
      const css = readFileSync(join(ROOT, theme), 'utf8');
      for (const face of ['body', 'heading']) {
        const url = tokenIn(css, 'root', `--preload-font-${face}`).replaceAll(
          '"',
          '',
        );
        expect(css).toContain(`src: url("${url}")`);
        expect(existsSync(join(ROOT, 'public', url)), url).toBe(true);
      }
    },
  );
});
