// What the specs expect, read from the same content and settings files the build reads, so a CMS edit of a
// price, a label or the phone number does not break a spec. Node only: the specs run in Playwright's Node
// process, never in the page.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
// js-yaml (a dev dependency) ships no type declarations; load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { TEXT_DEFAULTS } from '../../../src/lib/content-defaults';
import { resolveWhatsAppPhone } from '../../../src/lib/settings/whatsapp-phone';

const CONTENT = join(import.meta.dirname, '..', '..', '..', 'src', 'content');

const readText = (path: string): string =>
  readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

function readYaml<T>(path: string): T {
  return load(readText(path)) as T;
}

/** A file's copy over the defaults of the fields it leaves out (src/lib/content-defaults.ts). */
const withDefaults = <T>(defaults: Partial<T>, path: string): T =>
  ({ ...defaults, ...readYaml<Partial<T>>(path) }) as T;

/** The front matter of a Markdown content file. */
function readFrontMatter<T>(path: string): T {
  const match = /^---\n([\s\S]*?)\n---/.exec(readText(path));
  if (!match?.[1]) throw new Error(`${path} has no front matter`);
  return load(match[1]) as T;
}

export interface WhatsAppSettings {
  phone: string;
  header: string;
  orderRefTemplate: string;
  orderStatusTemplate: string;
  orderStatusDetailHeading: string;
  lineTemplate: string;
  lineTemplateNoVariant: string;
  totalTemplate: string;
  shippingFreeNote: string;
  shippingPendingNote: string;
  footer: string;
}

export interface ContactsCopy {
  sections: (
    | { type: 'heading' }
    | {
        type: 'contact';
        cards: { whatsapp: { label: string; prefill: string } };
      }
    | { type: 'map'; title: string; directions: string }
  )[];
}

export interface CartCopy {
  title: string;
  ariaDrawer: string;
  clearLabel: string;
  ariaClear: string;
  ariaClose: string;
  ariaRemove: string;
  ariaDecrease: string;
  ariaIncrease: string;
  undoRemoved: string;
  undoCleared: string;
  undoLabel: string;
  emptyLine1: string;
  emptyLine2: string;
  emptyButtonLabel: string;
  checkoutLabel: string;
  continueLabel: string;
  sentTitle: string;
  sentRestoreLabel: string;
  priceChanged: string;
  itemRemoved: string;
  ordersHeading: string;
  orderStatusLabel: string;
  ariaOrderStatus: string;
}

/** A link of the menu or the help column: its text and its address. */
interface MenuLink {
  label: string;
  href: string;
}

export interface HeaderCopy {
  nav: MenuLink[];
  aria: { cart: string; menu: string };
  theme: { toLight: string; toDark: string };
}

export interface SearchCopy {
  openLabel: string;
  inputLabel: string;
  viewAllTopLabel: string;
}

export interface NavDrawerCopy {
  ariaDrawer: string;
  ariaClose: string;
  ariaRemove: string;
}

export interface ProductPageCopy {
  quantityIncrease: string;
  addToCart: string;
  orderWhatsapp: string;
  orderNow: string;
  askAdd: string;
  askViewCart: string;
  askCancel: string;
}

export interface CollectionCopy {
  categoriesLabel: string;
  resultCount: { one: string; many: string };
  loadMoreLabel: string;
}

export interface SearchPageCopy {
  resultCount: { one: string; many: string };
}

export interface Variant {
  id: string;
  sku: string;
  title: string;
  price: { amount: number; currency: string };
  available: boolean;
}

export interface Product {
  handle: string;
  title: string;
  brand: string;
  tags: string[];
  /** The handles of the product's categories. */
  categories: string[];
  isCombo: boolean;
  variants: Variant[];
}

export interface Category {
  handle: string;
  title: string;
  order: number;
}

/** The WhatsApp settings with the number resolved as the site does: its own, else the store's phone. */
export const whatsapp = (): WhatsAppSettings => {
  const settings = withDefaults<WhatsAppSettings & { phone?: string }>(
    TEXT_DEFAULTS.settings.whatsapp,
    join(CONTENT, 'settings', 'whatsapp.yaml'),
  );
  const store = readYaml<{ phone: string }>(
    join(CONTENT, 'settings', 'store.yaml'),
  );
  return { ...settings, phone: resolveWhatsAppPhone(settings, store) };
};
/**
 * The two phone values as the YAML holds them, read without the resolver: the store's business phone and the
 * WhatsApp settings' own number (empty when they name none). A spec compares the order link with these, so
 * it does not agree with a broken resolver.
 */
export const storeHours = (): string =>
  readYaml<{ hours: string }>(join(CONTENT, 'settings', 'store.yaml')).hours;
export const storePhone = (): string =>
  readYaml<{ phone: string }>(join(CONTENT, 'settings', 'store.yaml')).phone;
/** The letters the order references start with, then a hyphen; empty when the store sets none. */
export const orderRefStart = (): string => {
  const { orderPrefix } = readYaml<{ orderPrefix?: string }>(
    join(CONTENT, 'settings', 'store.yaml'),
  );
  return orderPrefix ? `${orderPrefix}-` : '';
};
export const ownWhatsAppPhone = (): string =>
  readYaml<{ phone?: string }>(join(CONTENT, 'settings', 'whatsapp.yaml'))
    .phone ?? '';
export const cartCopy = (): CartCopy =>
  withDefaults<CartCopy>(
    TEXT_DEFAULTS.settings.cart,
    join(CONTENT, 'settings', 'cart.yaml'),
  );
const contactsCopy = (): ContactsCopy =>
  readYaml(join(CONTENT, 'pages', 'contacts.yaml'));
/** The section of one type of the contact page, as its YAML holds it (the page's sections are a list). */
export const contactsSection = <
  T extends ContactsCopy['sections'][number]['type'],
>(
  type: T,
): Extract<ContactsCopy['sections'][number], { type: T }> => {
  const found = contactsCopy().sections.find(
    (
      section,
    ): section is Extract<ContactsCopy['sections'][number], { type: T }> =>
      section.type === type,
  );
  if (!found) throw new Error(`No ${type} section in contacts.yaml`);
  return found;
};
/** The store's map location (the pin of the contact map and the start of the directions), when the settings give one. */
export const storeLocation = (): { lat: number; lng: number } | undefined =>
  readYaml<{ location?: { lat: number; lng: number } }>(
    join(CONTENT, 'settings', 'store.yaml'),
  ).location;
/** The map embed link the settings hold, which the page uses when there is no location. */
export const storeMapEmbedFallback = (): string =>
  readYaml<{ mapEmbedUrl: string }>(join(CONTENT, 'settings', 'store.yaml'))
    .mapEmbedUrl;
/** The text a card shows in its brand line when the product has no brand ("{store}" unless the settings say otherwise). */
export const brandFallback = (): string =>
  readYaml<{ brandFallback?: string }>(
    join(CONTENT, 'settings', 'product-card.yaml'),
  ).brandFallback ?? '';
/** The text of the footer's help link to an address (such as /#faq-envios), as the footer settings give it. */
export const helpLabel = (href: string): string => {
  const link = readYaml<{ help: MenuLink[] }>(
    join(CONTENT, 'settings', 'footer.yaml'),
  ).help.find((item) => item.href === href);
  if (!link) throw new Error(`No help link to ${href} in footer.yaml`);
  return link.label;
};
export const headerCopy = (): HeaderCopy =>
  withDefaults<HeaderCopy>(
    TEXT_DEFAULTS.settings.header,
    join(CONTENT, 'settings', 'header.yaml'),
  );
/** The text of the main menu's link to an address (such as /contacto/), as the header settings give it. */
export const menuLabel = (href: string): string => {
  const link = headerCopy().nav.find((item) => item.href === href);
  if (!link) throw new Error(`No menu link to ${href} in header.yaml`);
  return link.label;
};
export const searchCopy = (): SearchCopy =>
  withDefaults<SearchCopy>(
    TEXT_DEFAULTS.settings.search,
    join(CONTENT, 'settings', 'search.yaml'),
  );
export const navDrawerCopy = (): NavDrawerCopy =>
  withDefaults<NavDrawerCopy>(
    TEXT_DEFAULTS.settings['nav-drawer'],
    join(CONTENT, 'settings', 'nav-drawer.yaml'),
  );
export const productPageCopy = (): ProductPageCopy =>
  withDefaults<ProductPageCopy>(
    TEXT_DEFAULTS.pages.product,
    join(CONTENT, 'pages', 'product.yaml'),
  );
export const brandsMoreLabel = (): string => {
  const { sections } = readYaml<{
    sections: { type: string; moreLabel?: string }[];
  }>(join(CONTENT, 'pages', 'about.yaml'));
  const label = sections.find(
    (section) => section.type === 'brands',
  )?.moreLabel;
  if (!label) throw new Error('No brands section in about.yaml');
  return label;
};
export const collectionCopy = (): CollectionCopy =>
  withDefaults<CollectionCopy>(
    TEXT_DEFAULTS.pages.collection,
    join(CONTENT, 'pages', 'collection.yaml'),
  );
export const searchPageCopy = (): SearchPageCopy =>
  readYaml(join(CONTENT, 'pages', 'search.yaml'));

/** The store's name and its free-shipping threshold in dollars. */
export function storeValues(): { name: string; threshold: number } {
  const site = readYaml<{ name: string }>(
    join(CONTENT, 'settings', 'site.yaml'),
  );
  const store = readYaml<{ freeShippingThreshold: number }>(
    join(CONTENT, 'settings', 'store.yaml'),
  );
  return { name: site.name, threshold: store.freeShippingThreshold };
}

interface ProductFile {
  title: string;
  brand?: string;
  tags?: string[];
  categories: string[];
  isCombo?: boolean;
  draft?: boolean;
  variants: (Omit<Variant, 'available'> & { available?: boolean })[];
}

/** Every product on the site (hidden ones left out), in file order. The handle is the file name. */
export function products(): Product[] {
  const folder = join(CONTENT, 'products');
  return readdirSync(folder)
    .filter((name) => name.endsWith('.md'))
    .map((name) => ({
      name,
      data: readFrontMatter<ProductFile>(join(folder, name)),
    }))
    .filter(({ data }) => !data.draft)
    .map(({ name, data }) => {
      return {
        handle: name.slice(0, -'.md'.length),
        title: data.title,
        brand: data.brand ?? '',
        tags: data.tags ?? [],
        categories: data.categories,
        isCombo: data.isCombo ?? false,
        variants: data.variants.map((v) => ({
          ...v,
          available: v.available ?? true,
        })),
      };
    });
}

/** Every category, in the shop's order. The handle is the file name. */
export function categories(): Category[] {
  const folder = join(CONTENT, 'categories');
  return readdirSync(folder)
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => ({
      handle: name.slice(0, -'.yaml'.length),
      ...readYaml<{ title: string; order: number }>(join(folder, name)),
    }))
    .sort((a, b) => a.order - b.order);
}

/** A product with two or more flavours, all of them in stock: one to pick a flavour on. */
export function productWithFlavours(): Product {
  const found = products().find(
    (p) =>
      !p.isCombo &&
      p.variants.length > 1 &&
      p.variants.every((v) => v.available),
  );
  if (!found) throw new Error('The catalog has no product with two flavours');
  return found;
}

/** Fills `{name}` placeholders, as the site's own copy does. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}

/** A price as the cart and the message write it: "$90.00". */
export function money(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

/** Letters without accents, in lower case: how the search compares text. */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Joins message lines with line breaks and leaves out the blank ones, as the site's message builder does. */
export function joinMessage(parts: string[]): string {
  return parts
    .filter((line) => line.trim() !== '')
    .join('\n')
    .trim();
}

/** The primary button of Inicio's hero: its label and its link, as the home page's file holds them. */
export function homeHeroButton(): { label: string; href: string } {
  const home = readYaml<{
    sections: {
      type: string;
      primaryButton?: { label: string; href: string };
    }[];
  }>(join(CONTENT, 'pages', 'home.yaml'));
  const button = home.sections.find(
    (section) => section.type === 'hero',
  )?.primaryButton;
  if (!button) throw new Error('home.yaml has no hero with a primary button');
  return button;
}

/** The link under a section of Inicio of this type, such as the combos' "Ver todos los combos": its label and its link. */
export function homeSectionLink(type: string): { label: string; href: string } {
  const home = readYaml<{
    sections: { type: string; link?: { label: string; href: string } }[];
  }>(join(CONTENT, 'pages', 'home.yaml'));
  const link = home.sections.find((section) => section.type === type)?.link;
  if (!link) throw new Error(`home.yaml has no ${type} section with a link`);
  return link;
}

/** The title of the first category tile on Inicio: the first handle of its section in the home page's file, read as a category. */
export function firstHomeCategoryTitle(): string {
  const home = readYaml<{ sections: { type: string; handles?: string[] }[] }>(
    join(CONTENT, 'pages', 'home.yaml'),
  );
  const handle = home.sections.find((section) => section.type === 'categories')
    ?.handles?.[0];
  const title = categories().find(
    (category) => category.handle === handle,
  )?.title;
  if (!title)
    throw new Error(
      'home.yaml has no categories section with a known first handle',
    );
  return title;
}
