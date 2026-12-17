import { describe, expect, it } from 'vitest';
import { ICON_PATHS, type IconName } from './icon-paths';

/** Path data uses commands, numbers, separators and signs only. Anything else is a typo. */
const PATH_DATA = /^M[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/;

describe('ICON_PATHS', () => {
  it('holds exactly the storefront icon names', () => {
    expect(Object.keys(ICON_PATHS).sort()).toEqual([
      'arrow',
      'cart',
      'cat-creatine',
      'cat-female-care',
      'cat-kids',
      'cat-male-power',
      'cat-protein',
      'cat-vitamins',
      'cat-volume',
      'cat-weight-loss',
      'check',
      'chevron',
      'clock',
      'close',
      'instagram',
      'map-pin',
      'menu',
      'minus',
      'phone',
      'plus',
      'tiktok',
      'truck',
      'whatsapp',
    ]);
  });

  it.each(Object.keys(ICON_PATHS) as IconName[])(
    'draws %s with valid path data',
    (name) => {
      const paths = ICON_PATHS[name].paths;
      expect(paths.length).toBeGreaterThan(0);
      for (const path of paths) {
        expect(path.d).toMatch(PATH_DATA);
      }
    },
  );

  it('draws the cart outline and its two wheels', () => {
    expect(ICON_PATHS.cart.paths).toEqual([
      { d: 'M3 4h2l2.4 11h10.2l2-8H6.2' },
      { d: 'M7.6 19.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' },
      { d: 'M15.6 19.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' },
    ]);
  });

  it('fills only the TikTok glyph', () => {
    const filled = Object.entries(ICON_PATHS)
      .filter(([, icon]) => 'filled' in icon && icon.filled === true)
      .map(([name]) => name);
    expect(filled).toEqual(['tiktok']);
  });

  it('tilts the vitamins capsule with a transform', () => {
    expect(ICON_PATHS['cat-vitamins'].paths[0]).toEqual({
      d: 'M6.5 9h11a3 3 0 0 1 0 6h-11a3 3 0 0 1 0-6z',
      transform: 'rotate(-35 12 12)',
    });
  });
});
