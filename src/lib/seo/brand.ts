/**
 * The brand values that the document head, the web manifest and the icons share. They are read from the
 * theme file (src/styles/theme.css) while the site is built, as photo-theme.ts reads its tokens: the page
 * background of each theme, and the icon tile. No colour is written here by hand.
 */
import { readFileSync } from 'node:fs';

// From the project root, where the build and the tests run: a bundled module has no useful path of its own.
const THEME_FILE = 'src/styles/theme.css';

/** The blocks of the theme file: the light tokens (`@theme`), the dark re-map (`.dark`), and `:root`. */
const BLOCKS = {
  light: /@theme\s*\{([\s\S]*?)\n\}/,
  dark: /\.dark\s*\{([\s\S]*?)\n\}/,
  root: /:root\s*\{([\s\S]*?)\n\}/,
} as const;

/** The value a custom property has in one block of the theme. Comments are ignored; a missing token stops the build. */
export function tokenIn(
  css: string,
  block: keyof typeof BLOCKS,
  name: string,
): string {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const body = BLOCKS[block].exec(rules)?.[1] ?? '';
  const value = new RegExp(`${name}:\\s*([^;]+);`).exec(body)?.[1]?.trim();
  if (!value) {
    throw new Error(`theme.css: ${name} is missing from the ${block} block`);
  }
  return value;
}

const CSS = readFileSync(THEME_FILE, 'utf8');

/** The browser's toolbar colour of the page: the page background (`--color-surface`) in each theme. */
export const THEME_COLOR = {
  light: tokenIn(CSS, 'light', '--color-surface'),
  dark: tokenIn(CSS, 'dark', '--color-surface'),
} as const;

/** The icon tile and the install colour (`--color-icon-tile`). */
export const BRAND_COLOR = tokenIn(CSS, 'root', '--color-icon-tile');

/** Size in pixels of the default share image. Platforms crop it to about 1.91:1, so the logo stays in the centre. */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;
