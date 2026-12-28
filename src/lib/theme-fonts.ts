/**
 * The font files that the pages preload before their first paint. Each one is read from the @font-face of
 * src/styles/theme.css that declares it, so a font file is named once, in the theme.
 */
import { readFileSync } from 'node:fs';

// From the project root, where the build and the tests run (as photo-theme.ts reads it).
const THEME_FILE = 'src/styles/theme.css';

/** The URL of the file of the @font-face with this family, weight and style in a theme's CSS. Comments are ignored. */
export function fontFileIn(
  css: string,
  family: string,
  weight: string,
  style = 'normal',
): string {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of rules.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const body = match[1] ?? '';
    const url = /src:\s*url\("([^"]+)"\)/.exec(body)?.[1];
    const face = {
      family: /font-family:\s*"([^"]+)"/.exec(body)?.[1],
      weight: /font-weight:\s*([^;]+);/.exec(body)?.[1]?.trim(),
      style: /font-style:\s*([^;]+);/.exec(body)?.[1]?.trim(),
    };
    if (
      url &&
      face.family === family &&
      face.weight === weight &&
      face.style === style
    ) {
      return url;
    }
  }
  throw new Error(
    `theme.css: no @font-face for ${family} ${weight} ${style} with a file`,
  );
}

/** The URL of a font file of the theme, for a `<link rel="preload">`. A face that the theme does not declare stops the build. */
export function themeFontFile(
  family: string,
  weight: string,
  style?: string,
): string {
  return fontFileIn(readFileSync(THEME_FILE, 'utf8'), family, weight, style);
}
