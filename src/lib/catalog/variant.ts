import type { CartLine, Money, Product, ProductImage } from '../commerce/types';

/**
 * Variant titles that say there is no choice: the one default variant. Shopify's single-variant
 * title is "Default Title"; the template used "Default". Cart lines and WhatsApp messages leave such
 * a variant out.
 */
const DEFAULT_TITLES = new Set(['', 'default', 'default title']);

/** True for the one default variant, whatever its case or surrounding spaces. */
export function isDefaultVariant(title: string): boolean {
  return DEFAULT_TITLES.has(title.trim().toLowerCase());
}

/** The variant text a cart line shows: nothing for the default variant, the title otherwise. */
export function variantLabel(title: string): string {
  return isDefaultVariant(title) ? '' : title;
}

/** The most one order line can hold. */
const QUANTITY_MAX = 99;

/** A variant as the product page's order needs it. */
export interface OrderVariant {
  id: string;
  sku: string;
  title: string;
  price: Money;
  available: boolean;
}

/** A product as the product page's order needs it. Plain data, so the page can pass it to the browser. */
export interface OrderProduct {
  handle: string;
  title: string;
  sku: string;
  /** The net content as printed, such as "4 lb"; the cart line shows it after the variant. */
  size?: string;
  image?: Pick<ProductImage, 'src' | 'alt'>;
  variants: OrderVariant[];
}

/** The order view of a product: its title, SKU, first photo and variants. */
export function orderProductOf(product: Product): OrderProduct {
  const image = product.images[0];
  return {
    handle: product.handle,
    title: product.title,
    sku: product.sku,
    size: product.size,
    image: image ? { src: image.src, alt: image.alt } : undefined,
    variants: product.variants.map(({ id, sku, title, price, available }) => ({
      id,
      sku,
      title,
      price,
      available,
    })),
  };
}

/** The variant the page starts on: the first one that can be bought, else the first one. Undefined without variants. */
export function defaultVariant(
  variants: readonly OrderVariant[],
): OrderVariant | undefined {
  return variants.find((v) => v.available) ?? variants[0];
}

/** A whole quantity from 1 to QUANTITY_MAX. Anything that is not a finite number counts as 1. */
export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(QUANTITY_MAX, Math.max(1, Math.floor(value)));
}

/**
 * The cart line of one variant and quantity. The page's add-to-cart button and its WhatsApp order both
 * take their line from here, so the cart and the message always agree.
 */
export function productCartLine(
  product: OrderProduct,
  variant: OrderVariant,
  quantity: number,
): CartLine {
  return {
    variantId: variant.id,
    sku: variant.sku,
    productHandle: product.handle,
    title: product.title,
    variantTitle: variant.title,
    size: product.size,
    image: product.image,
    price: variant.price,
    quantity: clampQuantity(quantity),
  };
}
