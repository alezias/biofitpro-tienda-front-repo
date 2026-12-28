/**
 * The font files that pages preload before their first paint, read from the theme (the
 * --preload-font-* tokens of src/styles/theme.css), so a page names no font.
 */
import { readFileSync } from 'node:fs';
import { tokenIn } from './seo/brand';

// From the project root, where the build and the tests run (as photo-theme.ts reads it).
const THEME_FILE = 'src/styles/theme.css';

/** The URL of the theme's body or heading font file, for a `<link rel="preload">`. A missing token stops the build. */
export function themeFontFile(face: 'body' | 'heading'): string {
  const css = readFileSync(THEME_FILE, 'utf8');
  return tokenIn(css, 'root', `--preload-font-${face}`).replaceAll('"', '');
}
