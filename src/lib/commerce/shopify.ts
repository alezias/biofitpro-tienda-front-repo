/**
 * Shopify Storefront API client.
 * Connect a real store with two env vars:
 *   PUBLIC_SHOPIFY_DOMAIN=your-store.myshopify.com
 *   PUBLIC_SHOPIFY_STOREFRONT_TOKEN=xxxx   (Storefront API access token)
 *
 * Two uses:
 * - Build time: `fetchShopifyProducts` / `fetchShopifyCollections` feed the Shopify
 *   content loader (./shopify-loader.ts), which fills the same `products` and
 *   `categories` collections that local files fill in content mode.
 * - Runtime: `shopifyCheckoutUrl` creates a cart and returns Shopify's hosted
 *   checkout URL. Cart and checkout never become content.
 */
import type { CartLine, Money } from './types';
import { shopifyEnv } from './env';

const API_VERSION = '2025-07';
const PAGE_SIZE = 100;

type Fetch = typeof fetch;

export interface ShopifyClientOptions {
  domain?: string;
  /** Full GraphQL URL; overrides `domain` (tests, proxies). */
  endpoint?: string;
  token?: string;
  /** Injected in tests; defaults to the global fetch. */
  fetch?: Fetch;
}

export async function shopifyGql<T>(
  query: string,
  variables: Record<string, unknown> = {},
  options: ShopifyClientOptions = {},
): Promise<T> {
  const env = shopifyEnv();
  const domain = options.domain ?? env.domain;
  const token = options.token ?? env.token;
  const endpoint =
    options.endpoint ??
    env.endpoint ??
    (domain ? `https://${domain}/api/${API_VERSION}/graphql.json` : '');
  if (!endpoint || !token) {
    throw new Error(
      'Shopify Storefront API: set PUBLIC_SHOPIFY_DOMAIN and PUBLIC_SHOPIFY_STOREFRONT_TOKEN (COMMERCE_PROVIDER=shopify).',
    );
  }
  const doFetch = options.fetch ?? fetch;
  const res = await doFetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': token,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Shopify Storefront API: HTTP ${res.status}`);
  const json = (await res.json()) as {
    data?: T;
    errors?: { message: string }[];
  };
  if (json.errors?.length)
    throw new Error(`Shopify Storefront API: ${json.errors[0].message}`);
  return json.data as T;
}

// ── Storefront API shapes (only the fields we query) ─────────────────────────

interface ShopifyMoney {
  amount: string;
  currencyCode: string;
}
interface ShopifyImage {
  url: string;
  altText: string | null;
}
interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}
export interface ShopifyProduct {
  id: string;
  handle: string;
  title: string;
  description: string;
  descriptionHtml: string;
  tags: string[];
  images: { nodes: ShopifyImage[] };
  priceRange: { minVariantPrice: ShopifyMoney };
  compareAtPriceRange: { minVariantPrice: ShopifyMoney } | null;
  variants: {
    nodes: {
      id: string;
      sku: string | null;
      title: string;
      availableForSale: boolean;
      price: ShopifyMoney;
    }[];
  };
  collections: { nodes: { handle: string }[] };
}
export interface ShopifyCollection {
  id: string;
  handle: string;
  title: string;
  description: string | null;
  image: ShopifyImage | null;
}

const PRODUCTS_QUERY = /* GraphQL */ `
  query Products($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id
        handle
        title
        description
        descriptionHtml
        tags
        images(first: 6) { nodes { url altText } }
        priceRange { minVariantPrice { amount currencyCode } }
        compareAtPriceRange { minVariantPrice { amount currencyCode } }
        variants(first: 50) {
          nodes { id sku title availableForSale price { amount currencyCode } }
        }
        collections(first: 20) { nodes { handle } }
      }
    }
  }
`;

const COLLECTIONS_QUERY = /* GraphQL */ `
  query Collections($first: Int!, $after: String) {
    collections(first: $first, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { id handle title description image { url altText } }
    }
  }
`;

async function fetchAll<N>(
  query: string,
  field: 'products' | 'collections',
  options: ShopifyClientOptions,
): Promise<N[]> {
  const out: N[] = [];
  let after: string | null = null;
  do {
    const data: Record<string, { pageInfo: PageInfo; nodes: N[] }> =
      await shopifyGql(query, { first: PAGE_SIZE, after }, options);
    const page = data[field];
    out.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return out;
}

export function fetchShopifyProducts(
  options: ShopifyClientOptions = {},
): Promise<ShopifyProduct[]> {
  return fetchAll<ShopifyProduct>(PRODUCTS_QUERY, 'products', options);
}

export function fetchShopifyCollections(
  options: ShopifyClientOptions = {},
): Promise<ShopifyCollection[]> {
  return fetchAll<ShopifyCollection>(COLLECTIONS_QUERY, 'collections', options);
}

// ── Mapping to the raw data of the content collections (see ./schema.ts) ─────

function money(v: ShopifyMoney): Money {
  return { amount: Number(v.amount), currency: v.currencyCode };
}

export function productEntryData(
  p: ShopifyProduct,
  order: number,
): Record<string, unknown> {
  const min = p.priceRange.minVariantPrice;
  const compareAt = p.compareAtPriceRange?.minVariantPrice;
  return {
    id: p.id,
    title: p.title,
    // Shopify has SKUs on variants only: the product SKU is its first variant's, else its handle.
    sku: p.variants.nodes.find((v) => v.sku)?.sku || p.handle,
    description: p.description,
    descriptionHtml: p.descriptionHtml,
    images: p.images.nodes.map((i) => ({
      src: i.url,
      alt: i.altText ?? p.title,
    })),
    price: money(min),
    ...(compareAt && Number(compareAt.amount) > Number(min.amount)
      ? { compareAtPrice: money(compareAt) }
      : {}),
    variants: p.variants.nodes.map((v) => ({
      id: v.id,
      // Variants without a SKU in Shopify fall back to their id, so the field is never empty.
      sku: v.sku || v.id,
      title: v.title,
      available: v.availableForSale,
      price: money(v.price),
    })),
    tags: p.tags,
    categories: p.collections.nodes.map((c) => c.handle),
    order,
  };
}

export function categoryEntryData(
  c: ShopifyCollection,
  order: number,
): Record<string, unknown> {
  return {
    id: c.id,
    title: c.title,
    description: c.description ?? '',
    ...(c.image
      ? { image: { src: c.image.url, alt: c.image.altText ?? c.title } }
      : {}),
    order,
  };
}

// ── Runtime checkout ─────────────────────────────────────────────────────────

export async function shopifyCheckoutUrl(
  lines: CartLine[],
  options: ShopifyClientOptions = {},
): Promise<string> {
  const data = await shopifyGql<{
    cartCreate: {
      cart: { checkoutUrl: string } | null;
      userErrors: { message: string }[];
    };
  }>(
    `mutation ($lines: [CartLineInput!]!) {
       cartCreate(input: { lines: $lines }) {
         cart { checkoutUrl }
         userErrors { message }
       }
     }`,
    {
      lines: lines.map((l) => ({
        merchandiseId: l.variantId,
        quantity: l.quantity,
      })),
    },
    options,
  );
  const err = data.cartCreate.userErrors?.[0];
  if (err) throw new Error(`Shopify cartCreate: ${err.message}`);
  if (!data.cartCreate.cart)
    throw new Error('Shopify cartCreate: no cart returned');
  return data.cartCreate.cart.checkoutUrl;
}
