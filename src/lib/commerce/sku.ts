/**
 * SKU format and catalog checks. Pure (no Astro, no file access), so the schema, the
 * build and `npm run sku:next` share one definition.
 *
 * Format: <PREFIX>-<CODE>-<NUMBER>[-<SUFFIX>]
 *   PREFIX  the store's prefix, from src/data/settings/sku.json (e.g. NJX, BFP)
 *   CODE    the category's `skuCode` (2–5 capitals or digits, e.g. PRO)
 *   NUMBER  at least `minDigits` digits, zero-padded (001)
 *   SUFFIX  variants only, optional (e.g. -CHOC, -M); a variant without one shares its product's SKU
 * A product's SKU has no suffix; its variants' SKUs are the product SKU, with or without a suffix.
 */

export interface SkuSettings {
  prefix: string;
  minDigits: number;
}

export interface ParsedSku {
  prefix: string;
  code: string;
  number: number;
  /** The SKU without its variant suffix. */
  base: string;
  suffix?: string;
}

export const CATEGORY_CODE = /^[A-Z0-9]{2,5}$/;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function skuPatterns(settings: SkuSettings): {
  product: RegExp;
  variant: RegExp;
} {
  const head = `^${escapeRegExp(settings.prefix)}-[A-Z0-9]{2,5}-\\d{${settings.minDigits},}`;
  return {
    product: new RegExp(`${head}$`),
    variant: new RegExp(`${head}(-[A-Z0-9]+)?$`),
  };
}

/** The smallest SKU number the format allows, as the examples write it: 001 for three digits. */
export function skuNumberExample(settings: SkuSettings): string {
  return `${'0'.repeat(settings.minDigits - 1)}1`;
}

/** A human description of the format, for error messages. */
export function skuFormat(settings: SkuSettings): string {
  return `${settings.prefix}-<CATEGORY CODE>-<${skuNumberExample(settings)}>, variants optionally with -<SUFFIX>`;
}

export function parseSku(sku: string, settings: SkuSettings): ParsedSku | null {
  const m = new RegExp(
    `^(${escapeRegExp(settings.prefix)})-([A-Z0-9]{2,5})-(\\d{${settings.minDigits},})(?:-([A-Z0-9]+))?$`,
  ).exec(sku);
  if (!m?.[1] || !m[2]) return null;
  return {
    prefix: m[1],
    code: m[2],
    number: Number(m[3]),
    base: `${m[1]}-${m[2]}-${m[3]}`,
    ...(m[4] ? { suffix: m[4] } : {}),
  };
}

/** The first free SKU (no suffix) for a category code, after the highest number in use. */
export function nextSku(
  skus: Iterable<string>,
  code: string,
  settings: SkuSettings,
): string {
  let max = 0;
  for (const sku of skus) {
    const p = parseSku(sku, settings);
    if (p && p.code === code) max = Math.max(max, p.number);
  }
  return `${settings.prefix}-${code}-${String(max + 1).padStart(settings.minDigits, '0')}`;
}

export interface SkuCheckProduct {
  handle: string;
  sku: string;
  variants: { title: string; sku: string }[];
  /** The `skuCode` of each of the product's categories, by category handle (undefined when the category has none). */
  categoryCodes: Record<string, string | undefined>;
}

/**
 * Every SKU problem in the catalog, as messages that name the entries involved and suggest a free SKU.
 * - Always: two products or variants with the same SKU. A variant may share its own product's SKU (single variant).
 * - With `format`: SKUs not in the format, variants not under their product's SKU, and a SKU whose category code is
 *   not the `skuCode` of one of the product's categories.
 */
export function checkCatalogSkus(
  products: SkuCheckProduct[],
  settings: SkuSettings,
  { format }: { format: boolean },
): string[] {
  const all = products.flatMap((p) => [p.sku, ...p.variants.map((v) => v.sku)]);
  const suggest = (code: string) => nextSku(all, code, settings);
  const errors: string[] = [];
  const owners = new Map<string, string>();

  for (const p of products) {
    let sharedOwn = false;
    const entries = [
      { sku: p.sku, where: `product ${p.handle}`, product: true },
    ].concat(
      p.variants.map((v) => ({
        sku: v.sku,
        where: `${p.handle} (variant ${v.title})`,
        product: false,
      })),
    );
    for (const e of entries) {
      if (!e.product && e.sku === p.sku && !sharedOwn) {
        sharedOwn = true; // a variant without a suffix: the product's own SKU
        continue;
      }
      const other = owners.get(e.sku);
      if (other) {
        const code = parseSku(e.sku, settings)?.code;
        errors.push(
          `SKU "${e.sku}" is used by ${other} and ${e.where}.${code ? ` Next free: ${suggest(code)}.` : ''}`,
        );
      } else owners.set(e.sku, e.where);
    }

    if (!format) continue;
    const codes = [
      ...new Set(
        Object.values(p.categoryCodes).filter((c): c is string => !!c),
      ),
    ];
    const parsed = parseSku(p.sku, settings);
    if (!parsed || parsed.suffix) {
      const hint = codes[0] ? ` For example ${suggest(codes[0])}.` : '';
      errors.push(
        `Product ${p.handle}: SKU "${p.sku}" is not in the format ${skuFormat(settings)}.${hint}`,
      );
    } else if (!codes.includes(parsed.code)) {
      const missing = Object.entries(p.categoryCodes)
        .filter(([, c]) => !c)
        .map(([h]) => h);
      errors.push(
        codes.length
          ? `Product ${p.handle}: SKU "${p.sku}" has category code ${parsed.code}, but its categories (${Object.keys(p.categoryCodes).join(', ')}) use ${codes.join(' or ')}. Next free: ${codes.map(suggest).join(' or ')}.`
          : `Product ${p.handle}: SKU "${p.sku}" has category code ${parsed.code}, but ${missing.length ? `its categories (${missing.join(', ')}) have no skuCode` : 'it has no category'}.`,
      );
    }
    for (const v of p.variants) {
      if (v.sku === p.sku) continue;
      const pv = parseSku(v.sku, settings);
      if (!pv?.suffix || (parsed && pv.base !== parsed.base)) {
        errors.push(
          `${p.handle} (variant ${v.title}): SKU "${v.sku}" must be the product's SKU "${p.sku}", optionally followed by -<SUFFIX> (e.g. ${p.sku}-${
            v.title
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 6) || 'A'
          }).`,
        );
      }
    }
  }
  return errors;
}
