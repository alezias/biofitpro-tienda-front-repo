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

/**
 * The main links, in header order. The combos link is in them only when the catalog has combos
 * (`withCombos`), so a store without combos has no link to its empty page.
 */
export function navLinks(
  header: Settings<'header'>,
  withCombos: boolean,
): SiteLink[] {
  return [
    { label: header.nav.home, href: routes.home() },
    { label: header.nav.shop, href: routes.shop() },
    ...(withCombos
      ? [{ label: header.nav.combos, href: routes.combos() }]
      : []),
    { label: header.nav.about, href: routes.about() },
    { label: header.nav.contact, href: routes.contact() },
  ];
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

/** The anchor of the home page question about payments, as home.yaml names it. */
const PAYMENT_QUESTION_ANCHOR = 'faq-pagos';

/** The anchor of the home page question about shipping costs, as home.yaml names it. */
const SHIPPING_QUESTION_ANCHOR = 'faq-envios';

/**
 * The "Ayuda" column of the footer. The payment and shipping links open their question on the home page
 * when `questionAnchors` (the anchors of the shown questions) has it, else they go to the questions section.
 */
export function footerHelpLinks(
  footer: Settings<'footer'>,
  questionAnchors: ReadonlySet<string> = new Set(),
): SiteLink[] {
  const question = (anchor: string): string =>
    questionAnchors.has(anchor) ? `${routes.home()}#${anchor}` : routes.faq();
  return [
    { label: footer.help.faq, href: routes.faq() },
    { label: footer.help.payment, href: question(PAYMENT_QUESTION_ANCHOR) },
    { label: footer.help.shipping, href: question(SHIPPING_QUESTION_ANCHOR) },
    { label: footer.help.about, href: routes.about() },
  ];
}
