import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fontFileIn, themeFontFile } from './theme-fonts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const CSS = `/* @font-face { font-family: "Fraunces"; src: url("/fonts/old.woff2"); font-weight: 600; font-style: normal; } */
@font-face {
  font-family: "Fraunces";
  src: url("/fonts/Fraunces-Medium.woff2") format("woff2");
  font-weight: 500;
  font-style: normal;
}
@font-face {
  font-family: "Fraunces";
  src: url("/fonts/Fraunces-SemiBold.woff2") format("woff2");
  font-weight: 600;
  font-style: normal;
}
@font-face {
  font-family: "Fraunces";
  src: url("/fonts/Fraunces-SemiBoldItalic.woff2") format("woff2");
  font-weight: 600;
  font-style: italic;
}
@font-face {
  font-family: "Fraunces Fallback Georgia";
  src: local("Georgia Bold"), local("Georgia-Bold");
  font-weight: 700;
  font-style: normal;
}
@font-face {
  font-family: "Manrope";
  src: url("/fonts/Manrope-Latin-Variable.woff2") format("woff2");
  font-weight: 400 800;
  font-style: normal;
}
`;

describe('fontFileIn', () => {
  it('reads the file of the face with the same family, weight and style', () => {
    expect(fontFileIn(CSS, 'Fraunces', '600')).toBe(
      '/fonts/Fraunces-SemiBold.woff2',
    );
    expect(fontFileIn(CSS, 'Fraunces', '600', 'italic')).toBe(
      '/fonts/Fraunces-SemiBoldItalic.woff2',
    );
    expect(fontFileIn(CSS, 'Manrope', '400 800')).toBe(
      '/fonts/Manrope-Latin-Variable.woff2',
    );
  });

  it.each(['60', '6000', '500 600'])(
    'stops when no face has the weight %s',
    (weight) => {
      expect(() => fontFileIn(CSS, 'Fraunces', weight)).toThrow(
        `theme.css: no @font-face for Fraunces ${weight} normal with a file`,
      );
    },
  );

  it('does not take a face that has no file of its own', () => {
    expect(() => fontFileIn(CSS, 'Fraunces Fallback Georgia', '700')).toThrow(
      'theme.css: no @font-face for Fraunces Fallback Georgia 700 normal with a file',
    );
  });
});

describe('themeFontFile', () => {
  it('names the two fonts the pages preload, from theme.css', () => {
    expect(themeFontFile('Manrope', '400 800')).toBe(
      '/fonts/Manrope-Latin-Variable.woff2',
    );
    expect(themeFontFile('Fraunces', '600')).toBe(
      '/fonts/Fraunces-SemiBold.woff2',
    );
  });

  it('points at files that exist in public/', () => {
    for (const url of [
      themeFontFile('Manrope', '400 800'),
      themeFontFile('Fraunces', '600'),
    ]) {
      expect(existsSync(join(ROOT, 'public', url)), url).toBe(true);
    }
  });
});
