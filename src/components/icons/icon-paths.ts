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
  'search',
  'expand',
  'collapse',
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
  // Brand glyph from Bootstrap Icons (MIT licence, see CREDITS.md). Its 16 by 16 drawing is
  // scaled to the 18 by 18 box that the other brand glyphs fill, centred on the grid.
  whatsapp: {
    filled: true,
    paths: [
      {
        d: 'M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232',
        transform: 'translate(3 3) scale(1.125)',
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
  search: {
    paths: [
      { d: 'M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0' },
      { d: 'M15.1 15.1L20 20' },
    ],
  },
  // The photo zoom pair: two diagonal arrows with rounded ends and no outer square, because the
  // round chip around the icon is the frame. Expand points out to the corners, collapse points in.
  expand: {
    paths: [
      { d: 'M14 4h6v6' },
      { d: 'M20 4l-6.5 6.5' },
      { d: 'M10 20H4v-6' },
      { d: 'M4 20l6.5-6.5' },
    ],
  },
  collapse: {
    paths: [
      { d: 'M20 4l-6 6' },
      { d: 'M14 4v6h6' },
      { d: 'M4 20l6-6' },
      { d: 'M10 20v-6H4' },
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
