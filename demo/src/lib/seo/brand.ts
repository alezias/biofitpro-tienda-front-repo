/**
 * The brand values that the document head, the web manifest and the icons share. Each hex value is a
 * theme token of src/styles/theme.css: `--color-surface` for the two themes, `--color-ink` for the
 * icons. A test reads that file and fails when a value drifts from its token.
 */

/** The browser's toolbar colour of the page: the page background (`--color-surface`). */
export const THEME_COLOR = {
  light: '#faf8f3',
  dark: '#111a29',
} as const;

/** The icon tile and the install colour (`--color-ink`, the navy of the icons). */
export const BRAND_COLOR = '#1f2e45';

/** Size in pixels of the default share image. Platforms crop it to about 1.91:1, so the logo stays in the centre. */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;
