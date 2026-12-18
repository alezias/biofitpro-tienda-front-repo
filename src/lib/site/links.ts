/**
 * The links of the header menu and of the footer's help column: each label comes from the settings
 * and each address from the routes, so a page moves in one place. Pure: the components pass the
 * settings they read.
 */
import { routes } from '../routes';
import type { Settings } from '../settings/schema';

export interface SiteLink {
  label: string;
  href: string;
}

/** The main links, in header order. */
export function navLinks(header: Settings<'header'>): SiteLink[] {
  return [
    { label: header.nav.home, href: routes.home() },
    { label: header.nav.shop, href: routes.shop() },
    { label: header.nav.combos, href: routes.combos() },
    { label: header.nav.about, href: routes.about() },
    { label: header.nav.contact, href: routes.contact() },
  ];
}

/**
 * The map link of the store's address: a Google Maps search for the street address and the city,
 * from the settings. The map embed on the contact page is an iframe source, not a place to link to.
 */
export function storeMapUrl(address: string, city: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, ${city}`)}`;
}

/** The "Ayuda" column of the footer. Payment and shipping answers are in the home page's questions. */
export function footerHelpLinks(footer: Settings<'footer'>): SiteLink[] {
  return [
    { label: footer.help.faq, href: routes.faq() },
    { label: footer.help.payment, href: routes.faq() },
    { label: footer.help.shipping, href: routes.faq() },
    { label: footer.help.about, href: routes.about() },
  ];
}
