import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { commerceProviderName } from './lib/commerce/env';
import { catalogSchemas } from './lib/commerce/schema';
import skuSettings from './data/settings/sku.json';
import { pagesSchema } from './lib/pages/schema';
import { shopifyLoader } from './lib/commerce/shopify-loader';
import { withSkuCheck } from './lib/commerce/sku-check-loader';

const provider = commerceProviderName();

const products = defineCollection({
  // The SKU checks need the whole catalog, so they run once the collection has loaded.
  loader:
    provider === 'shopify'
      ? withSkuCheck(shopifyLoader('products'), {
          settings: skuSettings,
          format: false,
        })
      : withSkuCheck(
          glob({ pattern: '**/*.md', base: './src/content/products' }),
          {
            settings: skuSettings,
            format: true,
            categoriesDir: 'src/content/categories',
          },
        ),
  schema: ({ image }) =>
    catalogSchemas(
      provider === 'shopify'
        ? { imageSrc: z.string(), categoryRef: z.string() }
        : {
            imageSrc: image(),
            categoryRef: reference('categories'),
            sku: skuSettings,
          },
    ).product,
});

const categories = defineCollection({
  loader:
    provider === 'shopify'
      ? shopifyLoader('categories')
      : glob({
          pattern: '**/*.{yaml,yml,json}',
          base: './src/content/categories',
        }),
  schema: ({ image }) =>
    catalogSchemas(
      provider === 'shopify'
        ? { imageSrc: z.string(), categoryRef: z.string() }
        : {
            imageSrc: image(),
            categoryRef: reference('categories'),
            sku: skuSettings,
          },
    ).category,
});

// Page copy: always local files, whichever commerce provider fills the catalog.
// One file per page in src/content/pages/, one collection: its schema is a discriminated union
// on `template`, so a CMS shows each file the form of its page.
const pages = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml,json}', base: './src/content/pages' }),
  schema: ({ image }) => pagesSchema(image),
});

export const collections = {
  products,
  categories,
  pages,
};
