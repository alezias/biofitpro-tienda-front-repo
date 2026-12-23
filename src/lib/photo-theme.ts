/**
 * How the store draws product photos, read from the theme file while the site is built. It is read
 * here, and not only by CSS, because the width asked of the image (`sizes`) depends on it.
 */
import { readFileSync } from 'node:fs';

// From the project root, where the build and the tests run: a bundled module has no useful path of its own.
// A plain read, because a CSS import comes back empty in the unit tests.
const THEME_FILE = 'src/styles/theme.css';

/** `cutout`: a packshot on a plinth. `fill`: the photo covers its frame edge to edge. */
export type PhotoStyle = 'cutout' | 'fill';

export interface PhotoTheme {
  readonly style: PhotoStyle;
  /** The shape of the photo's frame, as a CSS aspect ratio such as `1 / 1` or `4 / 5`. */
  readonly shape: string;
}

/** The value a theme file gives a custom property; comments are ignored. */
function token(css: string, name: string): string | undefined {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return new RegExp(`${name}:\\s*([^;}]+)`).exec(rules)?.[1]?.trim();
}

/** Reads the two photo tokens. A missing or misspelled one stops the build instead of being guessed. */
function parsePhotoTheme(css: string): PhotoTheme {
  const style = token(css, '--photo-style');
  if (style !== 'cutout' && style !== 'fill') {
    throw new Error(
      `theme.css: --photo-style must be cutout or fill, got ${style}`,
    );
  }
  const shape = token(css, '--photo-shape');
  if (!shape || !/^\d+ \/ \d+$/.test(shape)) {
    throw new Error(
      `theme.css: --photo-shape must be like 1 / 1, got ${shape}`,
    );
  }
  return { style, shape };
}

export function photoTheme(): PhotoTheme {
  return parsePhotoTheme(readFileSync(THEME_FILE, 'utf8'));
}
