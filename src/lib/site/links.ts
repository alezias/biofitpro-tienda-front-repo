/**
 * The links of the header menu and of the footer's help column. Each is a list the editor writes: a label
 * and an address, which is a path of the site or a full https:// address. This module turns the lists into
 * the links a page shows, and checks the addresses against the pages the build writes. Pure: the components
 * and the sitemap pass the settings and the catalog they read.
 */

import type { Collection } from '../commerce/types';
import { message } from '../content-messages';
import { LANGUAGES } from '../content-text';
import { pageOfAddress, routes, withFinalSlash } from '../routes';
import type { Settings } from '../settings/schema';
import { isExternalLink } from './address';

export interface SiteLink {
  label: string;
  href: string;
}

/** What a link list needs to decide which of its links show, and where they go. */
export interface LinkContext {
  /** Whether the catalog has a combo, so the combos page exists. */
  readonly withCombos: boolean;
  /** The ids the home page draws (see homeAnchorsOf). */
  readonly anchors: ReadonlySet<string>;
}

/**
 * The links that show, in list order, each with the address it goes to. A page's address is drawn with its final
 * slash (`withFinalSlash`), so the current page is marked and the host does not redirect. An item to the combos
 * page is left out when the catalog has no combo. An item to `/#name` goes to the questions section (`/#preguntas`)
 * when the home page does not draw `name`: a hidden section or question, or one with no anchor, as the footer
 * always did. Any other address keeps its query and anchor, so a link to a path with an anchor is never hidden.
 */
function siteLinks(
  items: readonly SiteLink[],
  context: LinkContext,
): SiteLink[] {
  return items.flatMap((item) => {
    if (pageOfAddress(item.href) === routes.combos() && !context.withCombos) {
      return [];
    }
    if (
      item.href.startsWith('/#') &&
      !context.anchors.has(item.href.slice(2))
    ) {
      return [{ label: item.label, href: routes.faq() }];
    }
    return [{ label: item.label, href: withFinalSlash(item.href) }];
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
    (link) =>
      !isExternalLink(link.href) && !pages.has(pageOfAddress(link.href)),
  );
}

/** A link that names no page, and the list it is in. A link to a hidden category also gives its title. */
export interface UnknownLink {
  readonly list: 'menu' | 'help';
  readonly link: SiteLink;
  readonly hiddenTitle?: string;
  /** The title of the hidden information page a link goes to. */
  readonly hiddenPageTitle?: string;
}

/**
 * The title of the hidden category a link goes to, or undefined. A category's page is `routes.category`
 * of its handle, so the link's path is compared with that.
 */
export function hiddenCategoryTitle(
  link: SiteLink,
  hidden: readonly Pick<Collection, 'handle' | 'title'>[],
): string | undefined {
  return hidden.find(
    (c) => pageOfAddress(link.href) === routes.category(c.handle),
  )?.title;
}

/** The title of the hidden information page a link goes to, or undefined. `handle` is its file name. */
export function hiddenInfoTitle(
  link: SiteLink,
  hidden: readonly Pick<Collection, 'handle' | 'title'>[],
): string | undefined {
  return hidden.find(
    (page) => pageOfAddress(link.href) === routes.info(page.handle),
  )?.title;
}

/**
 * The build's message for links that name no page: one line per link, in Spanish and then in English, with the
 * label and the address, so the editor can find the item. A link to a hidden category or information page names it instead.
 */
export function unknownLinksError(unknown: readonly UnknownLink[]): string {
  return LANGUAGES.flatMap((language) =>
    unknown.map(({ list, link, hiddenTitle, hiddenPageTitle }) => {
      const listName = message(
        list === 'menu' ? 'menuList' : 'helpList',
        language,
      );
      if (hiddenPageTitle !== undefined) {
        return message('hiddenInfoListLink', language, {
          label: link.label,
          list: listName,
          title: hiddenPageTitle,
        });
      }
      return hiddenTitle === undefined
        ? message('linkNotPage', language, {
            label: link.label,
            list: listName,
            href: link.href,
          })
        : message('hiddenCategoryListLink', language, {
            label: link.label,
            list: listName,
            title: hiddenTitle,
          });
    }),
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
 * Where the store's address links: to the map of the contact page while that page draws its map, else to the
 * store's directions, else to the contact page. A link to a map that is not drawn would lead nowhere.
 */
export function addressLink(
  mapShown: boolean,
  directions: string | undefined,
): string {
  if (mapShown) return routes.contactMap();
  return directions ?? routes.contact();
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
