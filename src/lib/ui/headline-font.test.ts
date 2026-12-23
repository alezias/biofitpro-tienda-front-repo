import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const GLOBAL_CSS = readFileSync(
  fileURLToPath(new URL('../../styles/global.css', import.meta.url)),
  'utf8',
);

/** The `@font-face` rules of the stylesheet, each as its text. */
function fontFaces(): string[] {
  return GLOBAL_CSS.match(/@font-face\s*\{[^}]*\}/g) ?? [];
}

/** The `@font-face` rules that declare one family. */
function facesOf(family: string): string[] {
  return fontFaces().filter((rule) =>
    rule.includes(`font-family: "${family}";`),
  );
}

/** The value of a declaration in one rule, with its whitespace collapsed. */
function declaration(rule: string, name: string): string | undefined {
  return rule
    .match(new RegExp(`${name}:([^;]*);`))?.[1]
    ?.replace(/\s+/g, ' ')
    .trim();
}

const STAND_INS = [
  'Fraunces Fallback Georgia',
  'Fraunces Fallback Times',
  'Fraunces Fallback Noto',
];

describe('headline font stack', () => {
  it('lists Fraunces, then its stand-ins, then the system serifs', () => {
    expect(declaration(GLOBAL_CSS, '--font-heading')).toBe(
      '"Fraunces", "Fraunces Fallback Georgia", "Fraunces Fallback Times", "Fraunces Fallback Noto", Georgia, "Times New Roman", serif',
    );
  });

  it.each(STAND_INS)(
    'gives %s a regular and an italic face, scaled to Fraunces',
    (family) => {
      const faces = facesOf(family);
      expect(faces).toHaveLength(2);
      expect(
        faces.map((rule) => declaration(rule, 'font-style')).sort(),
      ).toEqual(['italic', 'normal']);
      for (const rule of faces) {
        expect(rule).toMatch(/src: local\(/);
        for (const name of [
          'size-adjust',
          'ascent-override',
          'descent-override',
          'line-gap-override',
        ]) {
          expect(declaration(rule, name)).toMatch(/^\d+(\.\d+)?%$/);
        }
      }
    },
  );

  it('gives every Fraunces face the Latin range of Manrope', () => {
    const [manrope] = facesOf('Manrope');
    const range = declaration(manrope ?? '', 'unicode-range');
    expect(range).toBeDefined();
    const fraunces = facesOf('Fraunces');
    expect(fraunces).toHaveLength(4);
    for (const rule of fraunces) {
      expect(declaration(rule, 'unicode-range')).toBe(range);
    }
  });
});
