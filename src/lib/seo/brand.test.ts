import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BRAND_COLOR, THEME_COLOR, tokenIn } from './brand';
import { webManifest } from './manifest';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** The value of a custom property inside the block that opens with `opener`, in theme.css, read apart from brand.ts. */
function valueIn(opener: RegExp, name: string): string | undefined {
  const css = readFileSync(join(ROOT, 'src/styles/theme.css'), 'utf8');
  const block = css.match(opener)?.[1] ?? '';
  const value = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6});`));
  return value?.[1];
}

/** Width and height and colour type of a PNG, from its IHDR chunk. */
function pngHeader(path: string): {
  width: number;
  height: number;
  colorType: number;
} {
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    colorType: bytes[25] ?? -1,
  };
}

const PUBLIC = join(ROOT, 'public');

describe('brand colours', () => {
  it('are the theme tokens of theme.css', () => {
    expect(valueIn(/@theme\s*\{([\s\S]*?)\n\}/, '--color-surface')).toBe(
      THEME_COLOR.light,
    );
    expect(valueIn(/\.dark\s*\{([\s\S]*?)\n\}/, '--color-surface')).toBe(
      THEME_COLOR.dark,
    );
    expect(valueIn(/:root\s*\{([\s\S]*?)\n\}/, '--color-icon-tile')).toBe(
      BRAND_COLOR,
    );
  });
});

describe('tokenIn', () => {
  const CSS = `@theme {
  --color-surface: #f7f8f2;
  --color-surface-tint: #eaf0e1;
}
.dark {
  --color-surface: #131a12;
}
:root {
  /* --color-icon-tile: #000000; */
  --color-icon-tile: #477029;
}
`;

  it('reads a token from the block it is named for, ignoring comments', () => {
    expect(tokenIn(CSS, 'light', '--color-surface')).toBe('#f7f8f2');
    expect(tokenIn(CSS, 'dark', '--color-surface')).toBe('#131a12');
    expect(tokenIn(CSS, 'root', '--color-icon-tile')).toBe('#477029');
  });

  it('does not take a longer token name for the one asked for', () => {
    expect(() =>
      tokenIn(
        '@theme {\n  --color-surface-tint: #eaf0e1;\n}\n',
        'light',
        '--color-surface',
      ),
    ).toThrow('theme.css: --color-surface is missing from the light block');
  });

  it('stops the build when a token is not in the block', () => {
    expect(() => tokenIn(CSS, 'dark', '--color-surface-tint')).toThrow(
      'theme.css: --color-surface-tint is missing from the dark block',
    );
  });
});

describe('web manifest and icons', () => {
  const manifest = webManifest(
    { name: 'BioFitPro' },
    { city: 'Quito, Ecuador', countryCode: 'EC' },
  );

  it('names the store in Spanish and takes the brand colours', () => {
    expect(manifest.name).toBe('BioFitPro EC');
    expect(manifest.short_name).toBe('BioFitPro');
    expect(manifest.lang).toBe('es');
    expect(manifest.start_url).toBe('/');
    expect(manifest.theme_color).toBe(BRAND_COLOR);
    expect(manifest.background_color).toBe(THEME_COLOR.light);
  });

  it('lists icons that exist and have the size they declare, with a maskable one', () => {
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(
      true,
    );
    for (const icon of manifest.icons) {
      const file = join(PUBLIC, icon.src);
      expect(existsSync(file), icon.src).toBe(true);
      const side = Number(icon.sizes.split('x')[0]);
      expect(pngHeader(file)).toMatchObject({ width: side, height: side });
    }
  });

  it('ships a 180 px opaque apple touch icon (no alpha channel)', () => {
    const header = pngHeader(join(PUBLIC, 'apple-touch-icon.png'));
    expect(header).toMatchObject({ width: 180, height: 180 });
    expect([0, 2]).toContain(header.colorType);
  });

  it('ships a favicon.ico with the 16 and 32 px entries', () => {
    const ico = readFileSync(join(PUBLIC, 'favicon.ico'));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(2);
    expect([ico.readUInt8(6), ico.readUInt8(22)]).toEqual([16, 32]);
  });
});
