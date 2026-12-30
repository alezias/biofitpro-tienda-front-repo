/**
 * Runs the catalog-wide SKU checks (./sku.ts) when the `products` collection loads, so every
 * build fails on SKU problems: `astro build`, `astro dev`, and a CMS's own builds (a publish
 * check, for one). The checks see the whole catalog, which one entry's Zod schema cannot.
 *
 * Why not at render time: page renders also run in a CMS preview, which may render with field
 * values swapped for placeholder tokens (to map page text back to fields). A check there
 * would fail those renders.
 *
 * The wrapper keeps every property of the loader it wraps, so a tool that reads the loader's
 * options (a CMS reading `glob()`'s pattern and base) still sees them.
 */
import type { Loader, LoaderContext } from 'astro/loaders';
import { message } from '../content-messages';
import type { Language } from '../content-text';
import { checkVariantIds, type StoredVariant } from './codes';
import {
  checkCatalogSkus,
  type SkuCheckProduct,
  type SkuSettings,
} from './sku';

interface Options {
  settings: SkuSettings;
  /** Check the format and the category codes too (local catalog), not only duplicates (remote catalog). */
  format: boolean;
  /** Folder of the category files, relative to the project root: their `skuCode` is read from there. */
  categoriesDir?: string;
  /** The language of the problem messages (CMS_LANGUAGE, read by the content config). */
  language: Language;
}

/** The few node:fs calls used here. The template has no Node type definitions, so they are typed by hand. */
interface Fs {
  existsSync(path: URL): boolean;
  readdirSync(path: URL): string[];
  readFileSync(path: URL, encoding: 'utf8'): string;
}

/** Each category file's `skuCode`, by handle (the file name). A plain line read: skuCode is a flat scalar. */
async function categoryCodes(
  root: URL,
  dir: string,
): Promise<Map<string, string | undefined>> {
  const fs = (await import(/* @vite-ignore */ 'node:fs' as string)) as Fs;
  const folder = new URL(`${dir.replace(/\/?$/, '/')}`, root);
  const codes = new Map<string, string | undefined>();
  if (!fs.existsSync(folder)) return codes;
  for (const file of fs.readdirSync(folder)) {
    if (!/\.(ya?ml|json)$/.test(file)) continue;
    const text = fs.readFileSync(new URL(file, folder), 'utf8');
    const code =
      /^\s*"?skuCode"?\s*:\s*["']?([A-Z0-9]{2,5})["']?\s*,?\s*$/m.exec(
        text,
      )?.[1];
    codes.set(file.replace(/\.\w+$/, ''), code);
  }
  return codes;
}

type ProductData = {
  sku?: string;
  variants: StoredVariant[];
  categories: ({ id: string } | string)[];
};

export async function checkSkus(
  context: Pick<LoaderContext, 'store' | 'config'>,
  options: Options,
): Promise<void> {
  const codes = options.categoriesDir
    ? await categoryCodes(context.config.root, options.categoriesDir)
    : new Map<string, string | undefined>();
  const products: SkuCheckProduct[] = context.store.values().map((entry) => {
    const d = entry.data as ProductData;
    const handles = d.categories.map((c) => (typeof c === 'string' ? c : c.id));
    return {
      handle: entry.id,
      sku: d.sku,
      variants: d.variants,
      categoryCodes: Object.fromEntries(handles.map((h) => [h, codes.get(h)])),
    };
  });
  const skuErrors = checkCatalogSkus(products, options.settings, {
    format: options.format,
    language: options.language,
  });
  // A remote catalog sends its own ids, so only the local one can end up with two alike.
  const errors = [
    ...(options.format ? checkVariantIds(products, options.language) : []),
    ...skuErrors,
  ];
  if (errors.length) {
    // The first problem is the first line: a CMS may show that line alone.
    const [first = '', ...others] = errors;
    throw new Error(
      [
        first,
        ...others.map((error) => `  ${error}`),
        ...(skuErrors.length ? [message('skuNextTip', options.language)] : []),
      ].join('\n'),
    );
  }
}

/** `loader`, checking the SKUs of the whole catalog after each full load. */
export function withSkuCheck<L extends Loader>(loader: L, options: Options): L {
  // A CMS that reads the config may stub `glob()` with an object that has no load(): leave it as it is.
  if (typeof loader.load !== 'function') return loader;
  return {
    ...loader,
    async load(context: LoaderContext) {
      await loader.load(context);
      await checkSkus(context, options);
    },
  };
}
