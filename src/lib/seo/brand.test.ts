import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BRAND_COLOR, THEME_COLOR } from './brand';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** The value of a custom property inside the block that opens with `opener`, in global.css. */
function tokenIn(opener: RegExp, name: string): string | undefined {
  const css = readFileSync(join(ROOT, 'src/styles/global.css'), 'utf8');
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
  it('match the theme tokens of global.css', () => {
    expect(tokenIn(/@theme\s*\{([\s\S]*?)\n\}/, '--color-surface')).toBe(
      THEME_COLOR.light,
    );
    expect(tokenIn(/\.dark\s*\{([\s\S]*?)\n\}/, '--color-surface')).toBe(
      THEME_COLOR.dark,
    );
    expect(tokenIn(/@theme\s*\{([\s\S]*?)\n\}/, '--color-primary')).toBe(
      BRAND_COLOR,
    );
  });
});

describe('web manifest and icons', () => {
  type Manifest = {
    name: string;
    short_name: string;
    lang: string;
    start_url: string;
    background_color: string;
    theme_color: string;
    icons: { src: string; sizes: string; type: string; purpose: string }[];
  };
  const manifest: Manifest = JSON.parse(
    readFileSync(join(PUBLIC, 'site.webmanifest'), 'utf8'),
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
