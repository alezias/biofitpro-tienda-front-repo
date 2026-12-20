/**
 * The catalog schema, shared by every source that fills the `products` and
 * `categories` content collections (Markdown/YAML files, or the Shopify loader).
 * It mirrors `Product` and `Collection` in ./types.ts; the content provider
 * (./content.ts) maps entries back to those types.
 *
 * Two fields depend on the source, so the schema is built by a factory:
 * - image `src`: Astro's `image()` for local files (optimized, and the CMS media
 *   picker works on it), or a plain URL string for remote images (Shopify CDN).
 * - product → category links: `reference('categories')` for local files (the CMS
 *   offers a picker), or plain handles for Shopify.
 */
import { z } from 'astro/zod';
import { ICON_NAMES } from './icons';
import { CATEGORY_CODE, type SkuSettings, skuFormat, skuPatterns } from './sku';

/** Anything that parses to an image source: Astro's ImageMetadata or a URL string. */
type ImageSrc = z.ZodType<{ src: string } | string>;
type CategoryRef = z.ZodType<{ collection: string; id: string } | string>;

const money = z.object({
  amount: z
    .number()
    .nonnegative()
    .describe('Amount in the currency, e.g. 45 or 12.5.'),
  currency: z
    .string()
    .length(3)
    .default('USD')
    .describe('ISO 4217 currency code, e.g. USD. Default USD.'),
});

/**
 * `sku`: when given, SKUs must follow the store's format (./sku.ts). Local catalogs pass it; a remote
 * catalog (Shopify) keeps its own SKUs, so only their uniqueness is checked (in ./content.ts).
 * `priceSource`: "variants" (local catalog) has no price field, so the CMS form shows none, and refuses a
 * stored product price, since the price is the lowest variant price (./content.ts). "stored" (Shopify) keeps
 * the price its catalog sends.
 */
export function catalogSchemas({
  imageSrc,
  categoryRef,
  sku: skuSettings,
  priceSource = 'stored',
}: {
  imageSrc: ImageSrc;
  categoryRef: CategoryRef;
  sku?: SkuSettings;
  priceSource?: 'stored' | 'variants';
}) {
  const productImage = z.object({
    src: imageSrc.describe(
      'The image: a file under src/assets/ (local catalog) or a URL (Shopify).',
    ),
    alt: z
      .string()
      .default('')
      .describe(
        'Text that describes the image for screen readers and search engines.',
      ),
  });

  /** Stock keeping unit: required, and unique across every product and variant (checked at build, ./content.ts). */
  const anySku = z.string().trim().min(1);
  const patterns = skuSettings && skuPatterns(skuSettings);
  const formatMessage = skuSettings && `SKU format: ${skuFormat(skuSettings)}`;
  const productSku = patterns
    ? anySku.regex(patterns.product, formatMessage)
    : anySku;
  const variantSku = patterns
    ? anySku.regex(patterns.variant, formatMessage)
    : anySku;

  const variant = z.object({
    id: z
      .string()
      .describe(
        'Unique id of the variant; the cart uses it. Never change it once orders exist.',
      ),
    sku: variantSku.describe(
      "Variant SKU: the product's SKU, optionally with -SUFFIX (e.g. BFP-PRO-001-CHOC).",
    ),
    title: z
      .string()
      .describe(
        'What the customer picks, e.g. "M" or "Chocolate". "Default" for a single-variant product.',
      ),
    price: money.describe('Price of this variant.'),
    available: z
      .boolean()
      .default(true)
      .describe(
        'Whether it can be bought. Off: shown crossed out. Default on.',
      ),
  });

  // Each field's .describe() text is its explanation in docs/content-model.md (the master glossary).
  const productFields = z.object({
    id: z
      .string()
      .optional()
      .describe(
        'Internal id. Optional: defaults to the file name, which is also the URL handle.',
      ),
    title: z.string().describe('Product name, as shown on the site.'),
    sku: productSku.describe(
      'Product SKU: <PREFIX>-<CATEGORY CODE>-<NUMBER>, e.g. BFP-PRO-001. Unique.',
    ),
    description: z
      .string()
      .optional()
      .describe(
        'Plain-text summary for search results and link previews. Empty: taken from the description text.',
      ),
    descriptionHtml: z
      .string()
      .optional()
      .describe(
        'Description as HTML, filled by Shopify. Local products use the Markdown text below the fields.',
      ),
    images: z
      .array(productImage)
      .default([])
      .describe('Product photos; the first is the main one.'),
    price: money
      .optional()
      .describe(
        'Shopify only: the price its catalog sends. A local product stores none: its price is the lowest variant price.',
      ),
    compareAtPrice: money
      .optional()
      .describe(
        'Former price. Set and higher than the price: the product shows as on sale.',
      ),
    variants: z
      .array(variant)
      .min(1)
      .describe(
        'What the customer chooses from (size, flavor…). At least one.',
      ),
    tags: z
      .array(z.string())
      .default([])
      .describe(
        'Words for search and filters within a category, e.g. "vegan".',
      ),
    categories: z
      .array(categoryRef)
      .default([])
      .describe('Categories the product is listed in.'),
    order: z
      .number()
      .optional()
      .describe(
        'Position in listings: lower first. Without it, after the ordered products, by file name.',
      ),
    brand: z
      .string()
      .optional()
      .describe(
        'Brand shown on the card and the product page, e.g. "Monverd".',
      ),
    size: z
      .string()
      .optional()
      .describe(
        'Net content as printed on the label, e.g. "4 lb" or "120 softgels".',
      ),
    servings: z
      .number()
      .int()
      .positive()
      .optional()
      .describe('Servings per package.'),
    benefits: z
      .array(z.string())
      .default([])
      .describe('Benefits listed on the product page, one per item.'),
    includes: z
      .array(z.string())
      .default([])
      .describe('Items of a combo, in order.'),
    isCombo: z
      .boolean()
      .default(false)
      .describe(
        'Marks a combo: the combo badge, the Combos page and "Arma tu combo".',
      ),
    promo: z
      .string()
      .optional()
      .describe('Offer label shown as an orange pill, e.g. "3 x $50.00".'),
    featured: z
      .boolean()
      .default(false)
      .describe('Shown in the "Destacados" section of the home page.'),
    variantKind: z
      .enum(['flavor', 'option'])
      .default('flavor')
      .describe(
        'What the variants are: "flavor" (sabores) or "option" (presentations and other choices).',
      ),
    reviewNote: z
      .string()
      .optional()
      .describe(
        'INTERNAL, never shown on the site. A note for editors, e.g. a catalog discrepancy to check.',
      ),
    catalogPage: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        'INTERNAL, never shown on the site. The page of the source (PDF) catalog this product is on.',
      ),
  });

  // A stored price in a local file would drift from the variant prices, so it is refused, not ignored.
  // The local schema leaves `price` out of its fields, so the JSON schema a CMS reads has no price input,
  // and it keeps unknown keys so that a stray `price` reaches the check below instead of being dropped.
  // The type stays that of the full schema: the content provider reads `price` from either source.
  const product: typeof productFields =
    priceSource === 'variants'
      ? (productFields
          .omit({ price: true })
          .loose()
          .refine((p) => p.price === undefined, {
            message:
              'Remove the price line: a local product has no price of its own, its price is the lowest variant price.',
            path: ['price'],
          }) as unknown as typeof productFields)
      : productFields;

  const category = z.object({
    id: z
      .string()
      .optional()
      .describe(
        'Internal id. Optional: defaults to the file name, which is also the URL handle.',
      ),
    title: z.string().describe('Category name, as shown on the site.'),
    description: z
      .string()
      .default('')
      .describe('Short text under the category title.'),
    image: productImage
      .optional()
      .describe('Picture of the category on the home page.'),
    skuCode: z
      .string()
      .regex(CATEGORY_CODE, 'skuCode: 2–5 capital letters or digits')
      .optional()
      .describe(
        'Code of the category in product SKUs (2–5 capitals or digits, e.g. PRO). Its products must use it.',
      ),
    order: z.number().optional().describe('Position in listings: lower first.'),
    accent: z
      .enum(['default', 'kids', 'fem', 'masc'])
      .default('default')
      .describe(
        'Accent color of the category tile and chip: "default", "kids", "fem" or "masc".',
      ),
    icon: z
      .enum(ICON_NAMES)
      .default('leaf')
      .describe(
        'Icon of the category tile on the home page: dumbbell, bolt, flame, curves, capsule, heart, shield, smile or leaf.',
      ),
  });

  return { product, category };
}
