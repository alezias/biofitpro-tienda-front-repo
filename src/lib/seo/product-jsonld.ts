/**
 * The schema.org Product of a product page, read by search engines for product rich results. Pure: the
 * page passes the product and its own address, and writes the text that serializeJsonLd() returns.
 */
import type { Product } from '../commerce/types';

/** What every JSON-LD document of the site has: the schema.org context and a type. */
export interface JsonLdDocument {
  '@context': 'https://schema.org';
  '@type': string;
}

const IN_STOCK = 'https://schema.org/InStock';
const OUT_OF_STOCK = 'https://schema.org/OutOfStock';

interface ProductJsonLdOffer {
  '@type': 'Offer';
  sku: string;
  name: string;
  url: string;
  price: string;
  priceCurrency: string;
  availability: typeof IN_STOCK | typeof OUT_OF_STOCK;
}

interface ProductJsonLd {
  '@context': 'https://schema.org';
  '@type': 'Product';
  name: string;
  description?: string;
  sku: string;
  url: string;
  image: string[];
  brand?: { '@type': 'Brand'; name: string };
  offers?: ProductJsonLdOffer[];
}

/**
 * The JSON-LD of a product page. `pageUrl` is the page's absolute address: image paths are resolved
 * against it, and every offer links to it. Each variant is one offer, with its price (two decimals) and
 * its availability. A product without variants has no offers, and one without copy has no description,
 * so neither is claimed.
 */
export function productJsonLd(product: Product, pageUrl: URL): ProductJsonLd {
  const url = pageUrl.href;
  const data: ProductJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    sku: product.sku,
    url,
    image: product.images.map((image) => new URL(image.src, pageUrl).href),
  };
  if (product.description) data.description = product.description;
  if (product.brand) data.brand = { '@type': 'Brand', name: product.brand };
  if (product.variants.length > 0) {
    data.offers = product.variants.map((variant) => ({
      '@type': 'Offer',
      sku: variant.sku,
      name: variant.title,
      url,
      price: variant.price.amount.toFixed(2),
      priceCurrency: variant.price.currency,
      availability: variant.available ? IN_STOCK : OUT_OF_STOCK,
    }));
  }
  return data;
}

/** The characters that could close the script element or open a comment inside it, and their JSON escapes. */
const SCRIPT_ESCAPES = new Map([
  ['<', '\\u003c'],
  ['>', '\\u003e'],
  ['&', '\\u0026'],
]);

/**
 * The text of a `<script type="application/ld+json">`. In JSON, `<`, `>` and `&` occur only inside string
 * values, so their \u escapes keep the same values and stop a product name from closing the script early.
 */
export function serializeJsonLd(data: JsonLdDocument): string {
  return JSON.stringify(data).replace(
    /[<>&]/g,
    (ch) => SCRIPT_ESCAPES.get(ch) ?? ch,
  );
}
