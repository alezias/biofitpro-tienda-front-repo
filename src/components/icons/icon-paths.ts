import type { IconName as CategoryIconName } from '../../lib/commerce/icons';

/**
 * Geometry of the storefront icons, drawn on a 24 by 24 grid and taken from the design export.
 * Circles and rounded rectangles from the export are written as equivalent path data, so every
 * icon is a list of paths. The values are constants of this module and are rendered as attributes.
 * The category icons carry the names of the content schema (`ICON_NAMES`), so a category's icon
 * field resolves to the drawing with the same name.
 */

/** One path of an icon. `transform` is an optional SVG transform, used for the tilted capsule. */
interface IconPath {
  readonly d: string;
  readonly transform?: string;
}

/** An icon: its paths, and whether it is a solid glyph (brand marks) or an outline (everything else). */
export interface IconDef {
  readonly paths: readonly IconPath[];
  readonly filled?: boolean;
}

/** Icons the interface draws for its own controls and links, apart from the category icons. */
export const UI_ICON_NAMES = [
  'cart',
  'menu',
  'close',
  'plus',
  'minus',
  'check',
  'arrow',
  'chevron',
  'whatsapp',
  'instagram',
  'tiktok',
  'truck',
  'map-pin',
  'clock',
  'phone',
] as const;

/** The name of an interface icon. */
export type UiIconName = (typeof UI_ICON_NAMES)[number];

/**
 * Every icon the storefront draws, keyed by the name used in components. The type requires an
 * entry for each category icon of the content schema and for each interface icon.
 */
export const ICON_PATHS = {
  cart: {
    paths: [
      { d: 'M3 4h2l2.4 11h10.2l2-8H6.2' },
      { d: 'M7.6 19.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' },
      { d: 'M15.6 19.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' },
    ],
  },
  menu: {
    paths: [{ d: 'M4 7h16' }, { d: 'M4 12h16' }, { d: 'M4 17h16' }],
  },
  close: {
    paths: [{ d: 'M6 6l12 12' }, { d: 'M18 6L6 18' }],
  },
  plus: {
    paths: [{ d: 'M12 5v14' }, { d: 'M5 12h14' }],
  },
  minus: {
    paths: [{ d: 'M5 12h14' }],
  },
  check: {
    paths: [{ d: 'M5 12.5l4.5 4.5L19 7.5' }],
  },
  arrow: {
    paths: [{ d: 'M5 12h14' }, { d: 'M13 6l6 6-6 6' }],
  },
  chevron: {
    paths: [{ d: 'M6 9l6 6 6-6' }],
  },
  whatsapp: {
    paths: [
      { d: 'M6.8 18.9A9 9 0 1 1 10.4 20.4L4 21.5Z' },
      {
        d: 'M8.4 6.4H10.2L11.1 8.8L9.9 9.7A6.6 6.6 0 0 0 13.5 13.3L14.4 12.1L16.8 13V14.8A1.2 1.2 0 0 1 15.6 16A9 9 0 0 1 7.2 7.6A1.2 1.2 0 0 1 8.4 6.4Z',
      },
    ],
  },
  instagram: {
    paths: [
      {
        d: 'M9 4h6a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z',
      },
      { d: 'M8.4 12a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0' },
      { d: 'M16.8 7.2v.1' },
    ],
  },
  tiktok: {
    filled: true,
    paths: [
      {
        d: 'M19.6 7.7a4.9 4.9 0 0 1-3-1.1A4.9 4.9 0 0 1 15.4 3h-3.3v12.4a2.7 2.7 0 1 1-1.9-2.6V9.4a6 6 0 1 0 5.2 6V9.1a8.1 8.1 0 0 0 4.2 1.2z',
      },
    ],
  },
  truck: {
    paths: [
      { d: 'M3 7h11v9H3z' },
      { d: 'M14 10h4l3 3v3h-7' },
      { d: 'M5.4 17.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0' },
      { d: 'M15.4 17.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0' },
    ],
  },
  'map-pin': {
    paths: [
      { d: 'M12 21s-6.5-5.5-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.5 12 21 12 21z' },
      { d: 'M9.7 10a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0' },
    ],
  },
  clock: {
    paths: [
      { d: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0' },
      { d: 'M12 7.5V12l3 2' },
    ],
  },
  phone: {
    paths: [
      {
        d: 'M6 3h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4 5a2 2 0 0 1 2-2z',
      },
    ],
  },
  dumbbell: {
    paths: [
      { d: 'M6 8v8' },
      { d: 'M18 8v8' },
      { d: 'M3 10v4' },
      { d: 'M21 10v4' },
      { d: 'M6 12h12' },
    ],
  },
  bolt: {
    paths: [{ d: 'M13 3L5 13h6l-1 8 8-10h-6z' }],
  },
  flame: {
    paths: [
      {
        d: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.5 1 2 2 2 0-3-1-5 1-8z',
      },
    ],
  },
  curves: {
    paths: [
      { d: 'M8 3c-3 4-3 7 0 9s3 5 0 9' },
      { d: 'M16 3c3 4 3 7 0 9s-3 5 0 9' },
    ],
  },
  capsule: {
    paths: [
      {
        d: 'M6.5 9h11a3 3 0 0 1 0 6h-11a3 3 0 0 1 0-6z',
        transform: 'rotate(-35 12 12)',
      },
      { d: 'M9.5 7.2l5 9.6' },
    ],
  },
  heart: {
    paths: [
      {
        d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
      },
    ],
  },
  shield: {
    paths: [
      { d: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z' },
      { d: 'M9 12l2 2 4-4' },
    ],
  },
  smile: {
    paths: [
      { d: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0' },
      { d: 'M8.5 14c1 1.5 2 2 3.5 2s2.5-.5 3.5-2' },
      { d: 'M9 10v.5' },
      { d: 'M15 10v.5' },
    ],
  },
  leaf: {
    paths: [
      { d: 'M5 19c0-8 5-13 14-14 0 9-5 14-13 14' },
      { d: 'M5 19c3-4 6-6 9-8' },
    ],
  },
} as const satisfies Record<CategoryIconName | UiIconName, IconDef>;

/** The name of any icon in the storefront set. */
export type IconName = keyof typeof ICON_PATHS;
