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
import { message } from '../content-messages';
import type { Language } from '../content-text';
import { fillCodes, given, type StoredVariant } from './codes';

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

/** A human description of the format, for error messages, in the language they are shown in. */
export function skuFormat(settings: SkuSettings, language: Language): string {
  return message('skuShape', language, {
    prefix: settings.prefix,
    number: skuNumberExample(settings),
  });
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
  /** Left empty, the site fills it in (./codes.ts): only a stored SKU is checked. */
  sku?: string;
  variants: StoredVariant[];
  /** The `skuCode` of each of the product's categories, by category handle (undefined when the category has none). */
  categoryCodes: Record<string, string | undefined>;
}

/**
 * Every SKU problem in the catalog, as messages that name the entries involved and suggest a free SKU, in `language`.
 * - Always: two products or variants with the same SKU. A variant may share its own product's SKU (single variant).
 * - Only stored SKUs are checked: the ones the site fills in cannot break these rules.
 * - With `format`: SKUs not in the format, variants not under their product's SKU, and a SKU whose category code is
 *   not the `skuCode` of one of the product's categories.
 */
export function checkCatalogSkus(
  products: SkuCheckProduct[],
  settings: SkuSettings,
  { format, language }: { format: boolean; language: Language },
): string[] {
  const all = products.flatMap((p) =>
    [p.sku, ...p.variants.map((v) => v.sku)].filter(
      (sku): sku is string => given(sku) !== undefined,
    ),
  );
  const suggest = (code: string) => nextSku(all, code, settings);
  const nextFree = (sku: string) => message('skuNextFree', language, { sku });
  const errors: string[] = [];
  const owners = new Map<string, string>();

  for (const p of products) {
    let sharedOwn = false;
    const own = given(p.sku);
    const filled = fillCodes(p.handle, p).variants;
    // The variants that store a SKU, named as the site names them.
    const variants = p.variants.flatMap((v, i) => {
      const sku = given(v.sku);
      return sku ? [{ sku, title: filled[i]?.title ?? '' }] : [];
    });
    const entries = (
      own
        ? [
            {
              sku: own,
              where: message('skuOwnerProduct', language, { handle: p.handle }),
              product: true,
            },
          ]
        : []
    ).concat(
      variants.map((v) => ({
        sku: v.sku,
        where: message('skuOwnerVariant', language, {
          handle: p.handle,
          title: v.title,
        }),
        product: false,
      })),
    );
    for (const e of entries) {
      if (!e.product && e.sku === own && !sharedOwn) {
        sharedOwn = true; // a variant without a suffix: the product's own SKU
        continue;
      }
      const other = owners.get(e.sku);
      if (other) {
        const code = parseSku(e.sku, settings)?.code;
        errors.push(
          message('skuRepeated', language, {
            sku: e.sku,
            first: other,
            second: e.where,
          }) + (code ? ` ${nextFree(suggest(code))}` : ''),
        );
      } else owners.set(e.sku, e.where);
    }

    if (!format) continue;
    const codes = [
      ...new Set(
        Object.values(p.categoryCodes).filter((c): c is string => !!c),
      ),
    ];
    /** A SKU that must be in the format, with the code of one of the product's categories. */
    const checkOwnSku = (sku: string) => {
      const parsed = parseSku(sku, settings);
      if (!parsed || parsed.suffix) {
        const hint = codes[0]
          ? ` ${message('skuExample', language, { sku: suggest(codes[0]) })}`
          : '';
        errors.push(
          message('skuNotInFormat', language, {
            handle: p.handle,
            sku,
            format: skuFormat(settings, language),
          }) + hint,
        );
      } else if (!codes.includes(parsed.code)) {
        errors.push(wrongCode(sku, parsed.code));
      }
    };
    const wrongCode = (sku: string, code: string): string => {
      const or = message('orWord', language);
      const missing = Object.entries(p.categoryCodes)
        .filter(([, c]) => !c)
        .map(([h]) => h);
      if (codes.length) {
        return `${message('skuCategoryMismatch', language, {
          handle: p.handle,
          sku,
          code,
          categories: Object.keys(p.categoryCodes).join(', '),
          codes: codes.join(` ${or} `),
        })} ${nextFree(codes.map(suggest).join(` ${or} `))}`;
      }
      return missing.length
        ? message('skuNoSkuCode', language, {
            handle: p.handle,
            sku,
            code,
            categories: missing.join(', '),
          })
        : message('skuNoCategory', language, {
            handle: p.handle,
            sku,
            code,
          });
    };

    if (!own) {
      // With no product SKU to hang from, a stored variant SKU keeps the format and category code by itself.
      for (const v of variants) {
        const parsed = parseSku(v.sku, settings);
        if (!parsed) checkOwnSku(v.sku);
        else if (!codes.includes(parsed.code))
          errors.push(wrongCode(v.sku, parsed.code));
      }
      continue;
    }
    checkOwnSku(own);
    const parsed = parseSku(own, settings);
    for (const v of variants) {
      if (v.sku === own) continue;
      const pv = parseSku(v.sku, settings);
      if (!pv?.suffix || (parsed && pv.base !== parsed.base)) {
        const suffix =
          v.title
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 6) || 'A';
        errors.push(
          message('skuVariantOwner', language, {
            handle: p.handle,
            title: v.title,
            variantSku: v.sku,
            sku: own,
            example: `${own}-${suffix}`,
          }),
        );
      }
    }
  }
  return errors;
}
