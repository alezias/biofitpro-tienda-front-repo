/**
 * The sections of a page as the page shows them: each visible section of its list, in list order, with
 * what it takes from the catalog beside its copy. SectionList renders the result with one component per
 * section type.
 */
import { distinctBrands } from '../commerce/brands';
import type { CommerceProvider, Product } from '../commerce/types';
import {
  type CategoryTile,
  categoryTiles,
  comboProducts,
  heroProduct,
  linkedProducts,
} from '../home/catalog';
import type { Settings } from '../settings/schema';
import {
  addressLink,
  type SocialAccount,
  socialAccount,
  storeLocation,
  storeMapEmbedUrl,
  storeMapUrl,
} from '../site/links';
import type { Page } from './index';

/** One section of a page made of sections, any type. */
export type PageSection =
  | Page<'home'>['sections'][number]
  | Page<'about'>['sections'][number]
  | Page<'contacts'>['sections'][number];
export type SectionType = PageSection['type'];
type SectionCopy<T extends SectionType> = Extract<PageSection, { type: T }>;

type NoData = Record<never, never>;

/** What each section type takes from the catalog or the store. A new section type needs a line here. */
interface CatalogData {
  hero: { product?: Product; packshots: Product[] };
  categories: { tiles: CategoryTile[] };
  featured: { products: Product[] };
  howToOrder: NoData;
  goals: NoData;
  combos: { products: Product[] };
  faq: NoData;
  offers: NoData;
  /** The store's accounts: a missing one is not shown. */
  social: { instagram?: SocialAccount; tiktok?: SocialAccount };
  story: NoData;
  values: NoData;
  brands: { brands: string[] };
  closing: NoData;
  heading: NoData;
  /** The address card's link (see addressLink). */
  contact: { addressLink: string };
  /** The map embed and the directions link of the store; a missing embed means no map to show. `field` is the store setting the embed comes from. */
  map: { src?: string; href?: string; field: 'location' | 'mapEmbedUrl' };
}

/** A section ready to render: its type, its copy and its catalog data. These are the props of its component. */
export type ShownSection = {
  [T in SectionType]: { type: T; copy: SectionCopy<T> } & CatalogData[T];
}[SectionType];

/** The props of the component of one section type. */
export type SectionProps<T extends SectionType> = Extract<
  ShownSection,
  { type: T }
>;

/** The full product list, and the readers of one entry by name. */
export type Catalog = Pick<CommerceProvider, 'getProduct' | 'getCollection'> & {
  products: readonly Product[];
};

async function withCatalog(
  section: PageSection,
  catalog: Catalog,
  store: SectionStore,
  mapShown: boolean,
): Promise<ShownSection> {
  switch (section.type) {
    case 'hero':
      return {
        type: 'hero',
        copy: section,
        product: await heroProduct(catalog.getProduct, section.featuredProduct),
        packshots: await linkedProducts(catalog.getProduct, section.packshots),
      };
    case 'categories':
      return {
        type: 'categories',
        copy: section,
        tiles: await categoryTiles(
          section.handles,
          catalog.getCollection,
          catalog.products,
        ),
      };
    case 'featured':
      return {
        type: 'featured',
        copy: section,
        products: await linkedProducts(catalog.getProduct, section.products),
      };
    case 'combos':
      return {
        type: 'combos',
        copy: section,
        products: comboProducts(catalog.products),
      };
    case 'howToOrder':
      return { type: 'howToOrder', copy: section };
    case 'goals':
      return { type: 'goals', copy: section };
    case 'faq':
      return { type: 'faq', copy: section };
    case 'offers':
      return { type: 'offers', copy: section };
    case 'social':
      return {
        type: 'social',
        copy: section,
        instagram: socialAccount(store.instagram),
        tiktok: socialAccount(store.tiktok),
      };
    case 'story':
      return { type: 'story', copy: section };
    case 'values':
      return { type: 'values', copy: section };
    case 'brands':
      return {
        type: 'brands',
        copy: section,
        brands: distinctBrands(
          catalog.products.map((product) => product.brand),
        ),
      };
    case 'closing':
      return { type: 'closing', copy: section };
    case 'heading':
      return { type: 'heading', copy: section };
    case 'contact':
      return {
        type: 'contact',
        copy: section,
        addressLink: addressLink(
          mapShown,
          storeMapUrl(store.address, store.city, store.location),
        ),
      };
    case 'map':
      return {
        type: 'map',
        copy: section,
        src: storeMapEmbedUrl(store.location, store.mapEmbedUrl),
        href: storeMapUrl(store.address, store.city, store.location),
        field: storeLocation(store.location) ? 'location' : 'mapEmbedUrl',
      };
  }
}

/** A section with nothing to show is left out: featured or combos with no shown product, categories with no shown tile, social with no account, brands with no brand, a map with no map. */
function hasContent(section: ShownSection): boolean {
  switch (section.type) {
    case 'featured':
    case 'combos':
      return section.products.length > 0;
    case 'categories':
      return section.tiles.length > 0;
    case 'social':
      return Boolean(section.instagram || section.tiktok);
    case 'brands':
      return section.brands.length > 0;
    case 'map':
      return section.src !== undefined;
    default:
      return true;
  }
}

/** The store's facts that sections take: its social accounts, its address and its map. */
export type SectionStore = Pick<
  Settings<'store'>,
  'instagram' | 'tiktok' | 'address' | 'city' | 'location' | 'mapEmbedUrl'
>;

/**
 * Whether the contact page draws its map: the map section is in its list and not hidden, and the store has a
 * map. The address links of the footer and of the contact page follow it.
 */
export function contactMapShown(
  sections: readonly PageSection[],
  store: Pick<SectionStore, 'location' | 'mapEmbedUrl'>,
): boolean {
  return (
    sections.some((section) => section.type === 'map' && !section.hidden) &&
    storeMapEmbedUrl(store.location, store.mapEmbedUrl) !== undefined
  );
}

/**
 * The sections to render, in list order: hidden ones left out, each with its catalog data. The store's
 * accounts give the social section its cards; without any, that section is left out too. The store's map
 * gives the map section its frame; without one, that section is left out.
 */
export async function shownSections(
  sections: readonly PageSection[],
  catalog: Catalog,
  store: SectionStore,
): Promise<ShownSection[]> {
  const mapShown = contactMapShown(sections, store);
  const shown = await Promise.all(
    sections
      // The section with the page's main title has no `hidden` field.
      .filter((section) => !('hidden' in section && section.hidden))
      .map((section) => withCatalog(section, catalog, store, mapShown)),
  );
  return shown.filter(hasContent);
}
