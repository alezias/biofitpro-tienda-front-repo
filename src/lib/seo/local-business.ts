/**
 * The schema.org Store of the home and contact pages, read by Google, Bing and Apple Maps so they show the
 * same name, address and phone as the site. Pure: the layout passes the settings and the site address, and
 * writes the text that serializeJsonLd() returns. A field the settings do not have is left out, never guessed.
 */
import type { Settings } from '../settings/schema';
import { socialAccount, storeLocation } from '../site/links';
import type { JsonLdDocument } from './product-jsonld';

interface LocalBusinessJsonLd extends JsonLdDocument {
  '@type': 'Store';
  name: string;
  url: string;
  logo?: string;
  telephone?: string;
  address?: {
    '@type': 'PostalAddress';
    streetAddress?: string;
    addressLocality?: string;
    addressCountry?: string;
  };
  openingHours?: string;
  geo?: {
    '@type': 'GeoCoordinates';
    latitude: number;
    longitude: number;
  };
  sameAs?: string[];
}

interface LocalBusinessInput {
  /** The store name (`site.name`). */
  name: string;
  /** The store's settings: the address, the opening hours line, the map location and the social profiles. */
  store: Pick<
    Settings<'store'>,
    'address' | 'city' | 'hours' | 'instagram' | 'tiktok'
  > &
    Partial<Pick<Settings<'store'>, 'locality' | 'countryCode' | 'location'>>;
  /** The business phone (`store.phone`, not the WhatsApp order number), digits only, country code first. Empty or omitted: no phone. */
  phone?: string;
  /** The site's address: the business URL. */
  siteUrl: URL;
  /** Absolute address of the logo image. Omitted: no logo. */
  logoUrl?: string;
}

/** The schema.org day codes, keyed by the Spanish day name without accents. */
const DAYS = new Map([
  ['lunes', 0],
  ['martes', 1],
  ['miercoles', 2],
  ['jueves', 3],
  ['viernes', 4],
  ['sabado', 5],
  ['domingo', 6],
]);
const DAY_CODES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** "<day> a <day>, <h>:<mm> a <h>:<mm>" or "<day>, <h>:<mm> a <h>:<mm>": the only two shapes read. */
const HOURS_LINE =
  /^(\p{L}+)(?: a (\p{L}+))?, (\d{1,2}):(\d{2}) a (\d{1,2}):(\d{2})$/u;

function dayIndex(name: string): number | undefined {
  return DAYS.get(name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
}

const two = (n: number): string => String(n).padStart(2, '0');

/**
 * The schema.org `openingHours` text ("Mo-Fr 09:00-17:00") of an opening hours line, or undefined when the
 * line is not exactly one day or one day range followed by one time range: free text such as "Lunes a
 * viernes de 9 a 5, sábados con cita" cannot be mapped reliably, so it is not claimed.
 */
export function openingHoursText(line: string | undefined): string | undefined {
  if (!line) return undefined;
  const match = HOURS_LINE.exec(line.trim());
  if (!match) return undefined;
  const [, from, to, openH, openM, closeH, closeM] = match;
  const first = dayIndex(from ?? '');
  const last = to === undefined ? first : dayIndex(to);
  if (first === undefined || last === undefined || first > last)
    return undefined;
  const open = Number(openH) * 60 + Number(openM);
  const close = Number(closeH) * 60 + Number(closeM);
  const valid =
    Number(openH) < 24 &&
    Number(closeH) < 24 &&
    Number(openM) < 60 &&
    Number(closeM) < 60 &&
    open < close;
  if (!valid) return undefined;
  const days =
    first === last
      ? DAY_CODES[first]
      : `${DAY_CODES[first]}-${DAY_CODES[last]}`;
  return `${days} ${two(Number(openH))}:${openM}-${two(Number(closeH))}:${closeM}`;
}

/**
 * The JSON-LD of the store. The name and the site address are always there; the logo, the phone, the
 * address, the map coordinates (`geo`), the opening hours and the social profiles appear only when the
 * settings have them.
 */
export function localBusinessJsonLd(
  input: LocalBusinessInput,
): LocalBusinessJsonLd {
  const { store } = input;
  const data: LocalBusinessJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: input.name,
    url: input.siteUrl.href,
  };
  if (input.logoUrl) data.logo = input.logoUrl;
  if (input.phone) data.telephone = `+${input.phone}`;
  // The locality is the city alone when the settings give it; otherwise the city line is used as it is.
  const locality = store.locality || store.city;
  if (store.address || locality || store.countryCode) {
    data.address = { '@type': 'PostalAddress' };
    if (store.address) data.address.streetAddress = store.address;
    if (locality) data.address.addressLocality = locality;
    if (store.countryCode) data.address.addressCountry = store.countryCode;
  }
  const point = storeLocation(store.location);
  if (point) {
    data.geo = {
      '@type': 'GeoCoordinates',
      latitude: point.lat,
      longitude: point.lng,
    };
  }
  const hours = openingHoursText(store.hours);
  if (hours) data.openingHours = hours;
  const profiles = [
    socialAccount(store.instagram),
    socialAccount(store.tiktok),
  ].flatMap((account) => (account ? [account.url] : []));
  if (profiles.length > 0) data.sameAs = profiles;
  return data;
}
