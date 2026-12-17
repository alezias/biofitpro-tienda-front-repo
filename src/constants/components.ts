/**
 * All copy for the theme "shell": header, footer, drawers, modal, product card. The text lives in
 * JSON files under src/data/components/ (one per section), so it can be edited without touching
 * markup — by hand or in a git-based CMS that edits imported JSON. The JSON holds labels only; the
 * link addresses come from the routes here, so a page moves in one place.
 */

import announcement from '../data/components/announcement.json';
import cart from '../data/components/cart.json';
import footer from '../data/components/footer.json';
import header from '../data/components/header.json';
import navDrawer from '../data/components/nav-drawer.json';
import productCard from '../data/components/product-card.json';
import site from '../data/components/site.json';
import thanksModal from '../data/components/thanks-modal.json';
import { routes } from '../lib/routes';

export const SITE = site;
export const ANNOUNCEMENT = announcement;
export const HEADER = header;
export const FOOTER = footer;
export const THANKS_MODAL = thanksModal;
export const CART = cart;
export const NAV_DRAWER = navDrawer;
/** `ariaFav` / `ariaAdd` contain `{title}`: fill them with `fill()` from src/lib/text.ts. */
export const PRODUCT_CARD = productCard;

/** The main links, in header order. */
export const NAV_LINKS = [
  { label: HEADER.nav.home, href: routes.home() },
  { label: HEADER.nav.shop, href: routes.shop() },
  { label: HEADER.nav.combos, href: routes.combos() },
  { label: HEADER.nav.about, href: routes.about() },
  { label: HEADER.nav.contact, href: routes.contact() },
];

/** The "Ayuda" column of the footer. Payment and shipping answers are in the home page's questions. */
export const FOOTER_HELP_LINKS = [
  { label: FOOTER.help.faq, href: routes.faq() },
  { label: FOOTER.help.payment, href: routes.faq() },
  { label: FOOTER.help.shipping, href: routes.faq() },
  { label: FOOTER.help.about, href: routes.about() },
];
