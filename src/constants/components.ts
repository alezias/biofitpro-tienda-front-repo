/**
 * All copy for the theme "shell": header, footer, drawers, search, modal, product card.
 * The text lives in JSON files under src/data/components/ (one per section), so it can be
 * edited without touching markup — by hand or in a git-based CMS that edits imported JSON.
 * This module only re-exports them under their historical names.
 */
import site from '../data/components/site.json';
import announcement from '../data/components/announcement.json';
import header from '../data/components/header.json';
import search from '../data/components/search.json';
import footer from '../data/components/footer.json';
import thanksModal from '../data/components/thanks-modal.json';
import cart from '../data/components/cart.json';
import navDrawer from '../data/components/nav-drawer.json';
import productCard from '../data/components/product-card.json';

export const SITE = site;
export const ANNOUNCEMENT = announcement;
export const HEADER = header;
export const SEARCH = search;
export const FOOTER = footer;
export const THANKS_MODAL = thanksModal;
export const CART = cart;
export const NAV_DRAWER = navDrawer;
/** `ariaFav` / `ariaAdd` contain `{title}`: fill them with `fill()` from src/lib/text.ts. */
export const PRODUCT_CARD = productCard;
