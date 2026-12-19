import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(new URL('./global.css', import.meta.url), 'utf8');

/** The declarations of the first block that starts with `opener`, as token name to hex value. */
function tokens(opener: string): Map<string, string> {
  const start = CSS.indexOf(opener);
  if (start < 0) throw new Error(`no block starts with ${opener}`);
  const end = CSS.indexOf('\n}', start);
  const body = CSS.slice(start, end);
  return new Map(
    [...body.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-f]{6})\s*;/g)].map((m) => [
      m[1] as string,
      m[2] as string,
    ]),
  );
}

function channel(hex: string, at: number): number {
  const v = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return (
    0.2126 * channel(hex, 1) +
    0.7152 * channel(hex, 3) +
    0.0722 * channel(hex, 5)
  );
}

/** The WCAG contrast ratio of two hex colors. */
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function pair(
  theme: Map<string, string>,
  foreground: string,
  background: string,
): number {
  const fg = theme.get(foreground);
  const bg = theme.get(background);
  if (!fg || !bg) throw new Error(`missing ${foreground} or ${background}`);
  return contrast(fg, bg);
}

describe('the contrast of the category chip hover', () => {
  it('keeps the light chip text on its hover fill at 5:1 or more', () => {
    const light = tokens('@theme {');
    expect(
      pair(light, '--color-primary-hover', '--color-primary-tint-strong'),
    ).toBeGreaterThanOrEqual(5);
  });

  it('keeps the dark chip text on its hover fill at 4.5:1 or more, for both text colors the chips use', () => {
    const dark = tokens('.dark {');
    expect(
      pair(dark, '--color-primary-hover', '--color-primary-tint-strong'),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      pair(dark, '--color-ink-muted', '--color-primary-tint-strong'),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the dark chip fill clearly lighter than the card it sits on', () => {
    const dark = tokens('.dark {');
    expect(
      pair(dark, '--color-primary-tint-strong', '--color-surface-raised'),
    ).toBeGreaterThanOrEqual(1.5);
  });

  it('keeps white text on the primary hover fill above 4.5:1', () => {
    const light = tokens('@theme {');
    expect(
      pair(light, '--color-on-primary', '--color-primary-hover'),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
