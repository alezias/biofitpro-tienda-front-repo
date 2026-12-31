/** Shopify as a catalog source; registered in ../commerce/sources.ts. */
import { z } from 'astro/zod';
import type { RemoteSource } from '../commerce/source';
import { shopifyLoader } from './loader';

export const shopifySource: RemoteSource = {
  name: 'shopify',
  checkout: {
    name: 'shopify',
    reason: 'Shopify checkout only knows Shopify variant ids.',
  },
  loader: (kind) => shopifyLoader(kind),
  // Pictures are addresses on Shopify's CDN and categories are handles. Shopify sends the price and
  // the description as HTML, so both are stored.
  schema: () => ({
    imageSrc: z.string(),
    categoryRef: z.string(),
    priceSource: 'stored',
    htmlDescription: true,
  }),
  // Shopify keeps its own SKUs.
  skuRules: { format: false },
};
