/**
 * Keeps the cart in step with today's catalog. A cart line keeps the price it had when it was added, so
 * the build writes a small price list (see src/pages/cart-prices.json.ts) and the cart is checked
 * against it. Only a list in the expected form may change or remove a line: anything else leaves the
 * cart as it is, so ordering is never blocked. Saved orders are never touched.
 */
import { cartLines } from './cart';
import type { CartLine, Money, Product } from './commerce/types';
import { routes } from './routes';

/** What the price list says about one variant. */
export interface ListedVariant {
  price: Money;
  available: boolean;
  title: string;
  variantTitle: string;
  sku: string;
  size?: string;
  /** The address of the product's photo. */
  image?: string;
}

/** The price list file: each variant by its id. */
export interface PriceList {
  variants: Record<string, ListedVariant>;
}

/** Something the check did that the shopper must know about. `title` and `variantTitle` name the line. */
export type CartFinding = { title: string; variantTitle: string } & (
  | { kind: 'price'; price: Money }
  | { kind: 'removed' }
);

/**
 * The price list of the catalog. A product without variants is listed under its product id, the id its
 * card would add, and cannot be bought, as its card says. Two variants with one id stop the build: a
 * cart line could not tell them apart.
 */
export function buildPriceList(products: readonly Product[]): PriceList {
  const listed = new Map<string, ListedVariant>();
  for (const product of products) {
    const variants = product.variants.length
      ? product.variants
      : [
          {
            id: product.id,
            sku: product.sku,
            title: '',
            price: product.price,
            available: false,
          },
        ];
    for (const variant of variants) {
      const other = listed.get(variant.id);
      if (other) {
        throw new Error(
          `Two variants share the id "${variant.id}": "${other.title}" and "${product.title}"`,
        );
      }
      listed.set(variant.id, {
        price: variant.price,
        available: variant.available,
        title: product.title,
        variantTitle: variant.title,
        sku: variant.sku,
        size: product.size,
        image: product.images[0]?.src,
      });
    }
  }
  return { variants: Object.fromEntries(listed) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isOptionalText = (value: unknown): boolean =>
  value === undefined || typeof value === 'string';

function isListedVariant(value: unknown): value is ListedVariant {
  return (
    isRecord(value) &&
    isRecord(value.price) &&
    Number.isFinite(value.price.amount) &&
    typeof value.price.currency === 'string' &&
    typeof value.available === 'boolean' &&
    typeof value.title === 'string' &&
    typeof value.variantTitle === 'string' &&
    typeof value.sku === 'string' &&
    isOptionalText(value.size) &&
    isOptionalText(value.image)
  );
}

/**
 * The variants of a parsed price list, by id. Undefined when the value is not a price list, lists no
 * variant or has any entry in another form.
 */
export function parsePriceList(
  value: unknown,
): Map<string, ListedVariant> | undefined {
  if (!isRecord(value) || !isRecord(value.variants)) return undefined;
  const entries = Object.entries(value.variants);
  const listed = entries.filter((entry): entry is [string, ListedVariant] =>
    isListedVariant(entry[1]),
  );
  if (listed.length === 0 || listed.length !== entries.length) return undefined;
  return new Map(listed);
}

/** The line with the listed price, names and photo. Parts that did not change are kept as they are. */
function updatedLine(line: CartLine, listed: ListedVariant): CartLine {
  const samePrice =
    line.price.amount === listed.price.amount &&
    line.price.currency === listed.price.currency;
  const image =
    listed.image === line.image?.src
      ? line.image
      : listed.image === undefined
        ? undefined
        : { alt: line.image?.alt ?? listed.title, src: listed.image };
  return {
    ...line,
    title: listed.title,
    variantTitle: listed.variantTitle,
    sku: listed.sku,
    size: listed.size,
    image,
    price: samePrice ? line.price : listed.price,
  };
}

/**
 * The cart as the price list has it: sold-out and unlisted lines left out, the others updated. A changed
 * price and a removal are findings; a changed name or photo is not. `changed` is false when the cart
 * already matches.
 */
export function checkLines(
  lines: readonly CartLine[],
  listed: ReadonlyMap<string, ListedVariant>,
): { lines: CartLine[]; findings: CartFinding[]; changed: boolean } {
  const kept: CartLine[] = [];
  const findings: CartFinding[] = [];
  let changed = false;
  for (const line of lines) {
    const entry = listed.get(line.variantId);
    if (!entry?.available) {
      // A sold-out variant still has today's names; a removed one only has the line's own.
      const { title, variantTitle } = entry ?? line;
      findings.push({ kind: 'removed', title, variantTitle });
      changed = true;
      continue;
    }
    const next = updatedLine(line, entry);
    if (next.price !== line.price) {
      const { title, variantTitle, price } = next;
      findings.push({ kind: 'price', title, variantTitle, price });
    }
    if (JSON.stringify(next) !== JSON.stringify(line)) changed = true;
    kept.push(next);
  }
  return { lines: kept, findings, changed };
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** The price list as served now, or undefined when it cannot be read or is not one. */
async function fetchPriceList(
  fetcher: Fetcher,
): Promise<Map<string, ListedVariant> | undefined> {
  try {
    const response = await fetcher(routes.cartPrices(), { cache: 'no-cache' });
    return response.ok ? parsePriceList(await response.json()) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The cart check: reads the price list and applies it to the cart as it is when the answer arrives, so
 * quantities changed meanwhile are kept. Only the answer to the latest call counts. The cart is written
 * only when something changed. Resolves to what the shopper must be told.
 */
export function createCartRefresh(
  fetcher: Fetcher = (url, init) => fetch(url, init),
): () => Promise<CartFinding[]> {
  let latest = 0;
  return async () => {
    latest += 1;
    const request = latest;
    if (cartLines.get().length === 0) return [];
    const listed = await fetchPriceList(fetcher);
    if (request !== latest || !listed) return [];
    const result = checkLines(cartLines.get(), listed);
    if (result.changed) cartLines.set(result.lines);
    return result.findings;
  };
}
