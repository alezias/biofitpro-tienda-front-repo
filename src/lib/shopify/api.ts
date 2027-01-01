/**
 * Shopify Storefront API client.
 * Connect a real store with two env vars:
 *   PUBLIC_SHOPIFY_DOMAIN=your-store.myshopify.com
 *   PUBLIC_SHOPIFY_STOREFRONT_TOKEN=xxxx   (Storefront API access token)
 *
 * Build time only: `fetchShopifyProducts` / `fetchShopifyCollections` feed the Shopify
 * content loader (./loader.ts), which fills the same `products` and
 * `categories` collections that local files fill in content mode. The runtime checkout
 * (cart and hosted checkout URL) lives in ./checkout.ts.
 */
import type { Money } from '../commerce/types';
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
interface ShopifyVariant {
  id: string;
  sku: string | null;
  title: string;
  availableForSale: boolean;
  price: ShopifyMoney;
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
  variants: { pageInfo: PageInfo; nodes: ShopifyVariant[] };
  collections: { nodes: { handle: string }[] };
}
export interface ShopifyCollection {
  id: string;
  handle: string;
  title: string;
  description: string | null;
  image: ShopifyImage | null;
}

// The variants that come with each product. A product with more gets the rest from VARIANTS_QUERY.
const VARIANT_FIELDS =
  'id sku title availableForSale price { amount currencyCode }';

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
          pageInfo { hasNextPage endCursor }
          nodes { ${VARIANT_FIELDS} }
        }
        collections(first: 20) { nodes { handle } }
      }
    }
  }
`;

const VARIANTS_QUERY = /* GraphQL */ `
  query Variants($id: ID!, $first: Int!, $after: String) {
    product(id: $id) {
      variants(first: $first, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes { ${VARIANT_FIELDS} }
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

/** The product with every variant: the ones past its first page are read one page after another. */
async function withAllVariants(
  product: ShopifyProduct,
  options: ShopifyClientOptions,
): Promise<ShopifyProduct> {
  let { pageInfo } = product.variants;
  const nodes = [...product.variants.nodes];
  while (pageInfo.hasNextPage && pageInfo.endCursor) {
    const data: { product: Pick<ShopifyProduct, 'variants'> | null } =
      await shopifyGql(
        VARIANTS_QUERY,
        { id: product.id, first: PAGE_SIZE, after: pageInfo.endCursor },
        options,
      );
    if (!data.product) {
      throw new Error(
        `Shopify Storefront API: "${product.handle}" was gone before all its variants were read. Build again.`,
      );
    }
    nodes.push(...data.product.variants.nodes);
    pageInfo = data.product.variants.pageInfo;
  }
  return { ...product, variants: { pageInfo, nodes } };
}

/** Every product with every variant. Products with more variants than one page are completed one after another. */
export async function fetchShopifyProducts(
  options: ShopifyClientOptions = {},
): Promise<ShopifyProduct[]> {
  const products = await fetchAll<ShopifyProduct>(
    PRODUCTS_QUERY,
    'products',
    options,
  );
  const complete: ShopifyProduct[] = [];
  for (const product of products) {
    complete.push(await withAllVariants(product, options));
  }
  return complete;
}

export function fetchShopifyCollections(
  options: ShopifyClientOptions = {},
): Promise<ShopifyCollection[]> {
  return fetchAll<ShopifyCollection>(COLLECTIONS_QUERY, 'collections', options);
}

// ── Mapping to the raw data of the content collections (see ../commerce/schema.ts) ─────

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
