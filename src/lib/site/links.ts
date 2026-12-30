/**
 * The links of the header menu and of the footer's help column. Each is a list the editor writes: a label
 * and an address, which is a path of the site or a full https:// address. This module turns the lists into
 * the links a page shows, and checks the addresses against the pages the build writes. Pure: the components
 * and the sitemap pass the settings and the catalog they read.
 */

import { message } from '../content-messages';
import { LANGUAGES } from '../content-text';
import { routes } from '../routes';
import type { Settings } from '../settings/schema';
import { isExternalLink } from './address';

export interface SiteLink {
  label: string;
  href: string;
}

/** The questions of the home page, by anchor: those it shows, and every one that has an anchor. */
export interface QuestionAnchors {
  readonly shown: ReadonlySet<string>;
  readonly all: ReadonlySet<string>;
}

/** What a link list needs to decide which of its links show, and where they go. */
export interface LinkContext {
  /** Whether the catalog has a combo, so the combos page exists. */
  readonly withCombos: boolean;
  readonly questions: QuestionAnchors;
}

/** The part of an address before its query and fragment: `/#faq-pagos` is `/`, `/tienda/?q=1` is `/tienda/`. */
function pathOf(href: string): string {
  return href.split(/[?#]/, 1)[0] ?? '';
}

/**
 * The links that show, in list order, each with the address it goes to. An item to the combos page is left
 * out when the catalog has no combo. An item to a question of the home page goes to the questions section
 * (`/#preguntas`) when that question is not shown, as the footer always did; any other address stays as written,
 * so an anchor never hides a link.
 */
function siteLinks(
  items: readonly SiteLink[],
  context: LinkContext,
): SiteLink[] {
  return items.flatMap((item) => {
    if (pathOf(item.href) === routes.combos() && !context.withCombos) {
      return [];
    }
    const anchor = item.href.startsWith('/#') ? item.href.slice(2) : undefined;
    if (
      anchor !== undefined &&
      context.questions.all.has(anchor) &&
      !context.questions.shown.has(anchor)
    ) {
      return [{ label: item.label, href: routes.faq() }];
    }
    return [{ label: item.label, href: item.href }];
  });
}

/**
 * The main links, in the order the editor gave them. Each address is as the header settings hold it, with
 * the rules of `siteLinks`.
 */
export function navLinks(
  header: Settings<'header'>,
  context: LinkContext,
): SiteLink[] {
  return siteLinks(header.nav, context);
}

/** The links of a list whose address is a path that is no page the build writes (`pagePaths`). A full https:// address is not checked. */
export function unknownPageLinks(
  links: readonly SiteLink[],
  pagePaths: readonly string[],
): SiteLink[] {
  const pages = new Set(pagePaths);
  return links.filter(
    (link) => !isExternalLink(link.href) && !pages.has(pathOf(link.href)),
  );
}

/** A link that names no page, and the list it is in. */
export interface UnknownLink {
  readonly list: 'menu' | 'help';
  readonly link: SiteLink;
}

/**
 * The build's message for links that name no page: one line per link, in Spanish and then in English, with the
 * label and the address, so the editor can find the item.
 */
export function unknownLinksError(unknown: readonly UnknownLink[]): string {
  return LANGUAGES.flatMap((language) =>
    unknown.map(({ list, link }) =>
      message('linkNotPage', language, {
        label: link.label,
        list: message(list === 'menu' ? 'menuList' : 'helpList', language),
        href: link.href,
      }),
    ),
  ).join('\n');
}

/** A social account of the store: its handle as shown, and its profile link. */
export interface SocialAccount {
  handle: string;
  url: string;
}

/** The store's social account, when both its handle and its link are set. */
export function socialAccount(
  account: Settings<'store'>['tiktok'],
): SocialAccount | undefined {
  return account?.handle && account.url
    ? { handle: account.handle, url: account.url }
    : undefined;
}

/** The map location of the store, when both its coordinates are set. */
export function storeLocation(
  location: Settings<'store'>['location'],
): { lat: number; lng: number } | undefined {
  return location?.lat !== undefined && location.lng !== undefined
    ? { lat: location.lat, lng: location.lng }
    : undefined;
}

/**
 * The map embed of the store: the pin on its coordinates when the settings give a location, else the
 * embed link the settings hold. Undefined when neither is set: the store has no map. The embed needs no
 * key. Pure: the component passes the settings.
 */
export function storeMapEmbedUrl(
  location: Settings<'store'>['location'],
  fallback: string | undefined,
): string | undefined {
  const point = storeLocation(location);
  if (point)
    return `https://www.google.com/maps?q=${point.lat},${point.lng}&output=embed`;
  return fallback || undefined;
}

/**
 * The "Cómo llegar" link: directions to the store's coordinates when the settings give a location, else
 * a Google Maps search for the street address and the city. Undefined when there is neither, so the
 * button is left out. The map embed on the contact page is an iframe source, not a place to link to.
 */
export function storeMapUrl(
  address: string | undefined,
  city: string,
  location?: Settings<'store'>['location'],
): string | undefined {
  const point = storeLocation(location);
  if (point)
    return `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;
  if (!address) return undefined;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, ${city}`)}`;
}

/**
 * The "Ayuda" column of the footer, with the rules of `siteLinks`. An empty list gives no links, and the
 * column is not drawn.
 */
export function footerHelpLinks(
  footer: Settings<'footer'>,
  context: LinkContext,
): SiteLink[] {
  return siteLinks(footer.help, context);
}
