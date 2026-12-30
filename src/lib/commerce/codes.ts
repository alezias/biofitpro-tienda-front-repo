/**
 * The codes a local product may leave empty, filled in by the site: the product's SKU and each variant's
 * id, SKU and name. Pure, so the catalog the pages read and the build's checks use one definition.
 *
 * `handle` is the product's file name, which is also its address. A stored value always wins, and an empty
 * text counts as missing.
 */
import { message } from '../content-messages';
import type { Language } from '../content-text';

/** The name of a product's only variant when none is stored: the cart and the order message leave it out. */
const ONLY_VARIANT_TITLE = 'Default';

export interface StoredVariant {
  id?: string;
  sku?: string;
  title?: string;
}

export interface StoredCodes {
  sku?: string;
  variants: readonly StoredVariant[];
}

export interface FilledVariant {
  id: string;
  sku: string;
  title: string;
  /** True when the file stores no id, so this one follows the variant's name. */
  idFilled: boolean;
}

/** A stored text, or undefined when there is none or it is blank. */
export function given(value: string | undefined): string | undefined {
  return value?.trim() ? value : undefined;
}

/** A name as a part of an id: lower case, without accents, hyphens between its words. */
function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}

/** The product's SKU and its variants' codes, in the stored order. */
export function fillCodes(
  handle: string,
  { sku, variants }: StoredCodes,
): { sku: string; variants: FilledVariant[] } {
  const productSku = given(sku) ?? handle;
  const only = variants.length === 1;
  return {
    sku: productSku,
    variants: variants.map((variant) => {
      const title = given(variant.title) ?? (only ? ONLY_VARIANT_TITLE : '');
      const storedId = given(variant.id);
      const part = only ? '' : slug(title);
      const id = storedId ?? (part ? `${handle}-${part}` : handle);
      return {
        id,
        sku: given(variant.sku) ?? (only ? productSku : id),
        title,
        idFilled: storedId === undefined,
      };
    }),
  };
}

/**
 * A message for each two variants that end up with the same id, in one product or in two: the cart could
 * not tell them apart.
 */
export function checkVariantIds(
  products: readonly (StoredCodes & { handle: string })[],
  language: Language,
): string[] {
  const seen = new Map<string, { handle: string; title: string }>();
  return products.flatMap((product) =>
    fillCodes(product.handle, product).variants.flatMap(({ id, title }) => {
      const first = seen.get(id);
      if (first === undefined) {
        seen.set(id, { handle: product.handle, title });
        return [];
      }
      return [
        first.handle === product.handle
          ? message('variantIdRepeated', language, {
              handle: product.handle,
              id,
              first: first.title,
              second: title,
            })
          : message('variantIdShared', language, {
              id,
              first: first.handle,
              second: product.handle,
            }),
      ];
    }),
  );
}
