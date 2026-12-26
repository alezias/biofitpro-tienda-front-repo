/**
 * The web app manifest: what a browser reads to offer installing the store. Pure: the endpoint passes the
 * settings and writes the text that comes back, so the name, the city and the colours each live once.
 */
import { LANGUAGE } from '../locale';
import type { Settings } from '../settings/schema';
import { fill } from '../text';
import { BRAND_COLOR, THEME_COLOR } from './brand';

/** The home-screen label is cut to this many characters, which most launchers show whole. */
export const SHORT_NAME_LENGTH = 12;

/** The description, which names the store and its city by placeholder. */
const DESCRIPTION = 'Tienda en línea de {name}, {city}.';

/** The same, with what the store sells when its settings say it. */
const DESCRIPTION_WITH_LINE = 'Tienda en línea de {name}: {line}, {city}.';

export interface WebManifest {
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
}

/** The icons of the public folder: two plain ones and one that a launcher may crop to a shape. */
const ICONS: WebManifest['icons'] = [
  { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  {
    src: '/icon-maskable-512.png',
    sizes: '512x512',
    type: 'image/png',
    purpose: 'maskable',
  },
];

/**
 * The manifest of the store. The name is the store name followed by the country code when the store
 * settings have one ("Marca EC"); the short name is the store name alone, cut to 12 characters. The
 * description names what the store sells only when the settings say it.
 */
export function webManifest(
  site: Pick<Settings<'site'>, 'name'>,
  store: Pick<Settings<'store'>, 'city'> &
    Partial<Pick<Settings<'store'>, 'countryCode' | 'businessLine'>>,
): WebManifest {
  const name = store.countryCode
    ? `${site.name} ${store.countryCode}`
    : site.name;
  return {
    name,
    short_name: [...site.name].slice(0, SHORT_NAME_LENGTH).join(''),
    description: fill(
      store.businessLine ? DESCRIPTION_WITH_LINE : DESCRIPTION,
      { name, line: store.businessLine ?? '', city: store.city },
    ),
    lang: LANGUAGE,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: THEME_COLOR.light,
    theme_color: BRAND_COLOR,
    icons: ICONS.map((icon) => ({ ...icon })),
  };
}
