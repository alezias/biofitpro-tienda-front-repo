/**
 * The sections of the home page as the page shows them: each visible section of home.yaml, in
 * list order, with what it takes from the catalog beside its copy. SectionList renders the result
 * with one component per section type.
 */
import type { HandleLink } from '../catalog/listing';
import type { CommerceProvider, Product } from '../commerce/types';
import {
  type CategoryTile,
  categoryTiles,
  comboProducts,
  heroProduct,
  linkedProducts,
} from '../home/catalog';
import type { Settings } from '../settings/schema';
import { type SocialAccount, socialAccount } from '../site/links';
import type { Page } from './index';

/** One section of home.yaml, any type. */
export type HomeSection = Page<'home'>['sections'][number];
export type SectionType = HomeSection['type'];
type SectionCopy<T extends SectionType> = Extract<HomeSection, { type: T }>;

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

/**
 * The full product list, and the readers of one entry by name. `firstCombos` is the picked combos of the
 * listing copy (see firstInOrder); unset, the combos keep the catalog order.
 */
export type Catalog = Pick<CommerceProvider, 'getProduct' | 'getCollection'> & {
  products: readonly Product[];
  firstCombos?: readonly HandleLink[] | null;
};

async function withCatalog(
  section: HomeSection,
  catalog: Catalog,
  store: SocialStore,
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
        products: comboProducts(catalog.products, catalog.firstCombos),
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
  }
}

/** A section with nothing to show is left out: a combos section with no combo, a social one with no account. */
function hasContent(section: ShownSection): boolean {
  switch (section.type) {
    case 'combos':
      return section.products.length > 0;
    case 'social':
      return Boolean(section.instagram || section.tiktok);
    default:
      return true;
  }
}

/** The store's social accounts, as the settings hold them. */
export type SocialStore = Pick<Settings<'store'>, 'instagram' | 'tiktok'>;

/**
 * The sections to render, in list order: hidden ones left out, each with its catalog data. The store's
 * accounts give the social section its cards; without any, that section is left out too.
 */
export async function shownSections(
  sections: readonly HomeSection[],
  catalog: Catalog,
  store: SocialStore,
): Promise<ShownSection[]> {
  const shown = await Promise.all(
    sections
      .filter((section) => !section.hidden)
      .map((section) => withCatalog(section, catalog, store)),
  );
  return shown.filter(hasContent);
}
