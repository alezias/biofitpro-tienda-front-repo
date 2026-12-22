/**
 * The browser-tab title of a page: "<Página> — <tienda>", with the separator and the store name from
 * the site settings. A page that names none gets the site's own title, which the home page uses.
 * Pure: the layout passes the settings it reads.
 */
import { fillStore, type StoreValues } from '../settings/values';

/** The title parts of the site settings. */
export interface TitleSite {
  name: string;
  titleSeparator: string;
  defaultTitle: string;
}

/** The full browser-tab title for a page name, or for the site title when the page names none. */
export function pageTitle(
  page: string | undefined,
  site: TitleSite,
  values: StoreValues,
): string {
  if (page === undefined || page.trim() === '')
    return fillStore(site.defaultTitle, values);
  return `${page} ${site.titleSeparator} ${site.name}`;
}
