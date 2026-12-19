import { createHash } from 'node:crypto';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES } from '../../lib/commerce/icons';
import Icon from './Icon.astro';
import { ICON_PATHS, type IconName, UI_ICON_NAMES } from './icon-paths';

/** How many numbers each path command takes. A command may repeat its numbers. */
const ARGUMENTS = new Map<string, number>([
  ['M', 2],
  ['L', 2],
  ['H', 1],
  ['V', 1],
  ['C', 6],
  ['S', 4],
  ['Q', 4],
  ['T', 2],
  ['A', 7],
  ['Z', 0],
]);

/**
 * Structural check of path data: it starts with a move, uses known commands only, and every
 * command has the numbers it needs. A token that is neither a command nor a number fails.
 */
function isWellFormed(d: string): boolean {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)|\S/g) ?? [];
  if (tokens[0] !== 'M') {
    return false;
  }
  let needed = 0;
  let read = 0;
  for (const token of tokens) {
    const command = token.toUpperCase();
    if (token.length === 1 && ARGUMENTS.has(command)) {
      if (read !== 0) {
        return false;
      }
      needed = ARGUMENTS.get(command) ?? 0;
      continue;
    }
    if (needed === 0 || Number.isNaN(Number(token))) {
      return false;
    }
    read += 1;
    if (read === needed) {
      read = 0;
    }
  }
  return read === 0;
}

describe('path data check', () => {
  it.each([
    ['a move, lines and a close', 'M3 4h2l2.4 11h10.2z', true],
    ['an arc with its seven numbers', 'M1 2a1 1 0 0 1 2 2', true],
    ['a repeated pair after a line', 'M1 2L3 4 5 6', true],
    ['a line missing a number', 'M1 2L3', false],
    ['a number after a close', 'M1 2z 3', false],
    ['no leading move', 'L1 2', false],
    ['an unknown letter', 'M1 2X3 4', false],
    ['a stray sign', 'M1 2-', false],
  ])('accepts or rejects path data: %s', (_label, d, expected) => {
    expect(isWellFormed(d)).toBe(expected);
  });
});

describe('icon set', () => {
  it('draws the category icons of the content schema and the interface icons, and nothing else', () => {
    expect(Object.keys(ICON_PATHS).sort()).toEqual(
      [...ICON_NAMES, ...UI_ICON_NAMES].sort(),
    );
  });

  it('lists each category icon once, with the leaf as the default', () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
    expect(ICON_NAMES).toContain('leaf');
  });

  it.each(ICON_NAMES)('draws the category icon %s', (name) => {
    expect(ICON_PATHS[name].paths.length).toBeGreaterThan(0);
  });

  it.each(UI_ICON_NAMES)('draws the interface icon %s', (name) => {
    expect(ICON_PATHS[name].paths.length).toBeGreaterThan(0);
  });

  it.each(Object.keys(ICON_PATHS) as IconName[])(
    'draws %s with well-formed path data',
    (name) => {
      for (const path of ICON_PATHS[name].paths) {
        expect(isWellFormed(path.d)).toBe(true);
      }
    },
  );

  it.each(UI_ICON_NAMES)(
    'renders the interface icon %s in the Icon component',
    async (name) => {
      const container = await AstroContainer.create();
      const html = await container.renderToString(Icon, { props: { name } });
      expect(
        [...html.matchAll(/<path d="([^"]*)"/g)].map((match) => match[1]),
      ).toEqual(ICON_PATHS[name].paths.map((path) => path.d));
    },
  );

  it('draws the search icon as an outline: a ring and a handle', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Icon, {
      props: { name: 'search' },
    });
    expect(html).toContain('fill="none"');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(
      [...html.matchAll(/<path d="([^"]*)"/g)].map((match) => match[1]),
    ).toEqual([
      'M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0',
      'M15.1 15.1L20 20',
    ]);
  });

  it('draws the zoom pair as arrows from the centre to opposite corners, with no outer square', () => {
    expect(ICON_PATHS.expand.paths.map((path) => path.d)).toEqual([
      'M14 4h6v6',
      'M20 4l-6.5 6.5',
      'M10 20H4v-6',
      'M4 20l6.5-6.5',
    ]);
    expect(ICON_PATHS.collapse.paths.map((path) => path.d)).toEqual([
      'M20 4l-6 6',
      'M14 4v6h6',
      'M4 20l6-6',
      'M10 20v-6H4',
    ]);
    for (const name of ['expand', 'collapse'] as const) {
      expect('filled' in ICON_PATHS[name]).toBe(false);
      for (const path of ICON_PATHS[name].paths) {
        expect(path.d).not.toMatch(/z/i);
      }
    }
  });

  it('fills only the brand glyphs, WhatsApp and TikTok', () => {
    const filled = Object.entries(ICON_PATHS)
      .filter(([, icon]) => 'filled' in icon && icon.filled === true)
      .map(([name]) => name);
    expect([...filled].sort()).toEqual(['tiktok', 'whatsapp']);
  });

  it('keeps the upstream Bootstrap path of the WhatsApp glyph, scaled to the icon grid', () => {
    const paths: readonly { d: string; transform?: string }[] =
      ICON_PATHS.whatsapp.paths;
    expect(paths).toHaveLength(1);
    expect(paths[0]?.transform).toBe('translate(3 3) scale(1.125)');
    const d = paths[0]?.d ?? '';
    expect(d.startsWith('M13.601 2.326')).toBe(true);
    expect(d).toHaveLength(1041);
    expect(createHash('sha256').update(d).digest('hex')).toBe(
      'cdde7e9a4b721f7d04262fef48fbcaa80ded1e20492abc27c929e5a47a3fc205',
    );
  });

  it('tilts the capsule of the vitamins icon and leaves its stroke upright', () => {
    expect(
      ICON_PATHS.capsule.paths.map((path) =>
        'transform' in path ? path.transform : undefined,
      ),
    ).toEqual(['rotate(-35 12 12)', undefined]);
  });
});
