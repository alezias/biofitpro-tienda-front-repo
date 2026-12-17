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
