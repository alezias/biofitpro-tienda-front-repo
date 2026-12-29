import { shippingStatus } from '../checkout/shipping';
import type { Product } from '../commerce';
import type { Settings } from '../settings/schema';
import { fill } from '../text';

/** The count texts of the product-card settings: flavors, options and products, each in one and many. */
export type CountWords = Settings<'product-card'>['counts'];
type Plural = CountWords['product'];

/** A badge a product card can show. Each one is a kind of the Badge component. */
export type CardBadge = 'combo' | 'oferta' | 'envio' | 'agotado';

/** True when some variant costs more than the product's price, the lowest one. */
export function priceIsFrom(product: Product): boolean {
  return product.variants.some((v) => v.price.amount !== product.price.amount);
}

/**
 * True when the buyer has a choice to make (two or more variants). Such a card links to the product
 * page instead of adding a line to the cart.
 */
export function hasChoices(product: Product): boolean {
  return product.variants.length > 1;
}

/** "1 sabor" or "3 sabores": the text for one or for many, with {n} filled in. */
export function countLabel(n: number, words: Plural): string {
  return fill(n === 1 ? words.one : words.many, { n });
}

/** How many items of a combo its card names before the count of the rest. */
const COMBO_ITEMS_SHOWN = 3;

/**
 * The contents of a combo, for its card: the first items joined by " · ", then the count of the rest
 * from `more` (for example "+1"). Empty when the combo lists nothing.
 */
export function comboContents(
  includes: readonly string[],
  more: string,
): string {
  const names = includes.slice(0, COMBO_ITEMS_SHOWN).join(' · ');
  if (names === '') return '';
  const rest = comboRest(includes, more);
  return rest ? `${names} ${rest}` : names;
}

/** The count of the items a combo card does not name, such as "+1"; empty when it names them all. */
export function comboRest(includes: readonly string[], more: string): string {
  const rest = includes.length - COMBO_ITEMS_SHOWN;
  return rest > 0 ? fill(more, { n: rest }) : '';
}

/** The choice count of a product: flavors or options. With fewer than two variants there is no choice to show. */
function choiceCount(product: Product, words: CountWords): string | undefined {
  if (product.variants.length < 2) return undefined;
  if (product.variantKind === 'flavor') {
    return countLabel(product.variants.length, words.flavor);
  }
  if (product.variantKind === 'option') {
    return countLabel(product.variants.length, words.option);
  }
  return undefined;
}

/**
 * The meta line under the title: the net content, then what the buyer picks from.
 * A combo shows its contents (see comboContents); other products show their choice count.
 * Parts that are missing are left out, and the rest joins with " · " (for example
 * "4 lb · 2 sabores", "Chupapanza · Bloom · Fibra +1" or "" when there is nothing to show).
 */
export function cardMeta(product: Product, words: CountWords): string {
  const parts: string[] = [];
  if (product.size) parts.push(product.size);
  if (product.isCombo) {
    const contents = comboContents(product.includes ?? [], words.more);
    if (contents) parts.push(contents);
  } else {
    const choices = choiceCount(product, words);
    if (choices) parts.push(choices);
  }
  return parts.join(' · ');
}

/**
 * The badges of a card, in the order they stack: combo, offer, free shipping, sold out. The free
 * shipping badge follows the price the card shows (the lowest one, for "Desde"): one unit at or above
 * the store's threshold ships free, the same rule as the cart.
 */
export function cardBadges(
  product: Product,
  freeShippingThreshold: number | undefined,
): CardBadge[] {
  const badges: CardBadge[] = [];
  if (product.isCombo) badges.push('combo');
  if (product.promo || product.compareAtPrice) badges.push('oferta');
  if (shippingStatus(product.price.amount, freeShippingThreshold).free) {
    badges.push('envio');
  }
  if (!product.variants.some((v) => v.available)) badges.push('agotado');
  return badges;
}
