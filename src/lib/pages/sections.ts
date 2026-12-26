/**
 * The sections of the home page as the page shows them: each visible section of home.yaml, in
 * list order, with what it takes from the catalog beside its copy. SectionList renders the result
 * with one component per section type.
 */
import type { CommerceProvider, Product } from '../commerce/types';
import {
  type CategoryTile,
  categoryTiles,
  comboProducts,
  heroProduct,
  linkedProducts,
} from '../home/catalog';
import type { Page } from './index';

/** One section of home.yaml, any type. */
export type HomeSection = Page<'home'>['sections'][number];
export type SectionType = HomeSection['type'];
type SectionCopy<T extends SectionType> = Extract<HomeSection, { type: T }>;

type NoData = Record<never, never>;

/** What each section type takes from the catalog. A new section type needs a line here. */
interface CatalogData {
  hero: { product?: Product; packshots: Product[] };
  categories: { tiles: CategoryTile[] };
  featured: { products: Product[] };
  howToOrder: NoData;
  goals: NoData;
  combos: { products: Product[] };
  faq: NoData;
  offers: NoData;
  social: NoData;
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
  section: HomeSection,
  catalog: Catalog,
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
      return { type: 'social', copy: section };
  }
}

/** A combos section with no combo in the catalog has nothing to show. */
function hasContent(section: ShownSection): boolean {
  return section.type !== 'combos' || section.products.length > 0;
}

/** The sections to render, in list order: hidden ones left out, each with its catalog data. */
export async function shownSections(
  sections: readonly HomeSection[],
  catalog: Catalog,
): Promise<ShownSection[]> {
  const shown = await Promise.all(
    sections
      .filter((section) => !section.hidden)
      .map((section) => withCatalog(section, catalog)),
  );
  return shown.filter(hasContent);
}
