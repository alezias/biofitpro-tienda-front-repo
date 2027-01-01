/** Builds the item data of an event from cart lines, so every call site counts the same way. */
import { variantLabel } from '../catalog/variant';
import type { CartLine } from '../commerce/types';
import { CURRENCY } from '../locale';
import type { AnalyticsItem, ItemsData } from './events';

/** Rounds to cents, so a sum of prices carries no floating-point tail. */
const cents = (dollars: number): number => Math.round(dollars * 100) / 100;

/** The item of a cart line: the SKU when the line has one, else the variant id. */
function itemOf(line: CartLine): AnalyticsItem {
  const item: AnalyticsItem = {
    id: line.sku ?? line.variantId,
    name: line.title,
    price: line.price.amount,
    quantity: line.quantity,
  };
  // The default variant (an empty title, "Default", "Default Title") has no variant to report.
  const variant = variantLabel(line.variantTitle);
  if (variant) item.variant = variant;
  return item;
}

/** The items and the total value (in the store's currency) of cart lines. */
export function itemsData(lines: readonly CartLine[]): ItemsData {
  const items = lines.map(itemOf);
  return {
    items,
    value: cents(items.reduce((sum, i) => sum + i.price * i.quantity, 0)),
    currency: CURRENCY,
  };
}
