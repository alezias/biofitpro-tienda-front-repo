import type { Product } from '../commerce';

/** A badge a product card can show. Each one is a kind of the Badge component. */
export type CardBadge = 'combo' | 'oferta' | 'envio' | 'agotado';

/** A price as the card shows it: "$15.00", with "Desde" when the variants cost more. */
export function usd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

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

/** "1 sabor" or "3 sabores": the count with its noun in the right number. */
function countOf(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The choice count of a product: flavors or options. With fewer than two variants there is no choice to show. */
function choiceCount(product: Product): string | undefined {
  if (product.variants.length < 2) return undefined;
  if (product.variantKind === 'flavor') {
    return countOf(product.variants.length, 'sabor', 'sabores');
  }
  if (product.variantKind === 'option') {
    return countOf(product.variants.length, 'opción', 'opciones');
  }
  return undefined;
}

/**
 * The meta line under the title: the net content, then what the buyer picks from.
 * A combo shows how many products it holds; other products show their choice count.
 * Parts that are missing are left out, and the rest joins with " · " (for example
 * "4 lb · 2 sabores", "3 productos" or "" when there is nothing to show).
 */
export function cardMeta(product: Product): string {
  const parts: string[] = [];
  if (product.size) parts.push(product.size);
  if (product.isCombo) {
    const contents = product.includes?.length ?? 0;
    if (contents > 0) parts.push(countOf(contents, 'producto', 'productos'));
  } else {
    const choices = choiceCount(product);
    if (choices) parts.push(choices);
  }
  return parts.join(' · ');
}

/** The badges of a card, in the order they stack: combo, offer, free shipping, sold out. */
export function cardBadges(product: Product): CardBadge[] {
  const badges: CardBadge[] = [];
  if (product.isCombo) badges.push('combo');
  if (product.promo || product.compareAtPrice) badges.push('oferta');
  if (product.freeShipping) badges.push('envio');
  if (!product.variants.some((v) => v.available)) badges.push('agotado');
  return badges;
}
