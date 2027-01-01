/**
 * Provider-agnostic commerce types.
 * Every source (local content files, Shopify, Medusa…) maps its API into these shapes,
 * so pages and components never import provider-specific code.
 */
import type { ImageMetadata } from 'astro';
import type { IconName } from './icons';

export interface Money {
  amount: number;
  currency: string; // ISO 4217, the store's currency (src/lib/locale.ts)
}

export interface ProductImage {
  src: string;
  alt: string;
  /** The build-time image of a local file, so `<Image>` can optimize it. Unset for remote URLs. */
  source?: ImageMetadata;
}

export interface ProductVariant {
  id: string;
  sku: string;
  title: string; // e.g. "M / Black"
  price: Money;
  available: boolean;
  /** Set when the file stores no id and the site made one, so no stored field carries it. */
  idFilled?: boolean;
}

export interface Product {
  id: string;
  handle: string; // URL slug
  title: string;
  sku: string;
  description: string; // plain text (meta tags, search)
  descriptionHtml?: string; // rendered description, when the source has one
  images: ProductImage[];
  price: Money; // lowest variant price, unless the source sends its own (Shopify); see lowestVariantPrice in ./content.ts
  compareAtPrice?: Money; // for "sale" badges
  variants: ProductVariant[];
  tags: string[];
  collectionHandles: string[];
  // Storefront catalog fields. Optional: a provider that has no such data (Shopify) leaves them unset.
  brand?: string;
  size?: string; // net content as printed, e.g. "4 lb"
  servings?: number;
  benefits?: string[];
  includes?: string[]; // items of a combo, in order
  isCombo?: boolean;
  promo?: string; // orange pill, e.g. "3 x $50.00"
  variantKind?: 'flavor' | 'option';
  draft?: boolean; // hidden from the site; only set when true
}

export interface Collection {
  id: string;
  handle: string;
  title: string;
  description: string;
  image?: ProductImage;
  accent?: 'default' | 'accent-1' | 'accent-2' | 'accent-3';
  icon?: IconName;
  order?: number;
  draft?: boolean; // hidden from the site; only set when true
}

export interface CartLine {
  variantId: string;
  sku?: string; // variant SKU (optional: carts saved before SKUs existed lack it)
  productHandle: string;
  title: string;
  variantTitle: string;
  size?: string; // the product's net content, e.g. "4 lb" (optional: carts saved before it lack it)
  image?: ProductImage;
  price: Money;
  quantity: number;
}

/** Contract every commerce provider implements. */
export interface CommerceProvider {
  /** A hidden product is left out unless `drafts` asks for it. */
  listProducts(opts?: {
    collection?: string;
    limit?: number;
    drafts?: boolean;
  }): Promise<Product[]>;
  getProduct(
    handle: string,
    opts?: { drafts?: boolean },
  ): Promise<Product | null>;
  /** A hidden category is left out unless `drafts` asks for it. */
  listCollections(opts?: { drafts?: boolean }): Promise<Collection[]>;
  /** A hidden category is null unless `drafts` asks for it. */
  getCollection(
    handle: string,
    opts?: { drafts?: boolean },
  ): Promise<Collection | null>;
}
