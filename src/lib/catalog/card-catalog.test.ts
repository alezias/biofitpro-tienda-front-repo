import { readdirSync, readFileSync } from 'node:fs';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it, vi } from 'vitest';
import type { Product, ProductVariant } from '../commerce';
import { lowestVariantPrice } from '../commerce/content';
import { cardBadges } from './card';

// The content module imports Astro's content API, which only exists in a build. This test needs only the price rule.
vi.mock('astro:content', () => ({}));

/** The front matter of a product file, as the content collection reads it (the fields the badge uses). */
interface ProductFile {
  title: string;
  isCombo?: boolean;
  promo?: string;
  compareAtPrice?: { amount: number; currency: string };
  variants: {
    id: string;
    sku: string;
    title: string;
    price: { amount: number; currency: string };
    available?: boolean;
  }[];
}

const CONTENT = new URL('../../content/', import.meta.url);

function frontMatter(file: URL): ProductFile {
  const match = /^---\n([\s\S]*?)\n---/.exec(readFileSync(file, 'utf8'));
  if (!match) throw new Error(`No front matter in ${file.pathname}`);
  return load(match[1]) as ProductFile;
}

/** A product as the card gets it: its price is the lowest variant price, as in the content provider. */
function productOf(handle: string, file: ProductFile): Product {
  const variants: ProductVariant[] = file.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    title: v.title,
    price: v.price,
    available: v.available ?? true,
  }));
  return {
    id: handle,
    handle,
    title: file.title,
    sku: '',
    description: '',
    images: [],
    price: lowestVariantPrice(variants),
    variants,
    tags: [],
    collectionHandles: [],
    isCombo: file.isCombo,
    promo: file.promo,
    compareAtPrice: file.compareAtPrice,
  };
}

describe('the real catalog', () => {
  it('gives the free shipping badge to exactly the products whose price reaches the store threshold', () => {
    const store = load(
      readFileSync(new URL('settings/store.yaml', CONTENT), 'utf8'),
    ) as { freeShippingThreshold: number };
    const threshold = store.freeShippingThreshold;
    const folder = new URL('products/', CONTENT);
    const products = readdirSync(folder)
      .filter((name) => name.endsWith('.md'))
      .map((name) =>
        productOf(
          name.replace(/\.md$/, ''),
          frontMatter(new URL(name, folder)),
        ),
      );

    const reaching = products
      .filter((p) => p.price.amount >= threshold)
      .map((p) => p.handle);
    const badged = products
      .filter((p) => cardBadges(p, threshold).includes('envio'))
      .map((p) => p.handle);

    expect(badged).toEqual(reaching);
    expect(badged.length).toBeGreaterThan(0);
    expect(badged.length).toBeLessThan(products.length);
  });
});
