import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import skuSettings from './data/settings/sku.json';
import { commerceProviderName } from './lib/commerce/env';
import { catalogSchemas } from './lib/commerce/schema';
import { shopifyLoader } from './lib/commerce/shopify-loader';
import { withSkuCheck } from './lib/commerce/sku-check-loader';
import { contentLanguage } from './lib/content-language';
import {
  OPTIONAL_SETTINGS_DOCUMENTS,
  PAGE_DOCUMENTS,
  REQUIRED_SETTINGS_DOCUMENTS,
  withFixedSet,
} from './lib/fixed-set-loader';
import { infoSchema } from './lib/info/schema';
import { pagesSchema } from './lib/pages/schema';
import { settingsSchema } from './lib/settings/schema';

const provider = commerceProviderName();
// The language of the field labels, help and messages a CMS shows (CMS_LANGUAGE), read once here.
const language = contentLanguage();

const products = defineCollection({
  // The SKU checks need the whole catalog, so they run once the collection has loaded.
  loader:
    provider === 'shopify'
      ? withSkuCheck(shopifyLoader('products'), {
          settings: skuSettings,
          format: false,
          language,
        })
      : withSkuCheck(
          glob({ pattern: '**/*.md', base: './src/content/products' }),
          {
            settings: skuSettings,
            format: true,
            categoriesDir: 'src/content/categories',
            language,
          },
        ),
  schema: ({ image }) =>
    catalogSchemas(
      provider === 'shopify'
        ? { imageSrc: z.string(), categoryRef: z.string(), language }
        : {
            imageSrc: image(),
            categoryRef: reference('categories'),
            sku: skuSettings,
            priceSource: 'variants',
            language,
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
        ? { imageSrc: z.string(), categoryRef: z.string(), language }
        : {
            imageSrc: image(),
            categoryRef: reference('categories'),
            sku: skuSettings,
            language,
          },
    ).category,
});

// Page copy: always local files, whichever commerce provider fills the catalog.
// One file per page in src/content/pages/, one collection: its schema is a discriminated union
// on `template`, so a CMS shows each file the form of its page.
const pages = defineCollection({
  // The set of pages is fixed: a file outside it fails the build.
  loader: withFixedSet(
    glob({ pattern: '*.{yaml,yml,json}', base: './src/content/pages' }),
    {
      collection: 'pages',
      folder: 'src/content/pages',
      allowed: PAGE_DOCUMENTS,
    },
  ),
  // The home page links to catalog entries the way a product links to its categories.
  schema: ({ image }) =>
    pagesSchema(
      image,
      language,
      provider === 'shopify'
        ? undefined
        : {
            product: reference('products'),
            category: reference('categories'),
          },
    ),
});

// Settings and shell copy: one file per group in src/content/settings/, read per render through
// src/lib/settings. The schema is a discriminated union on `kind` (see ./lib/settings/schema.ts).
const settings = defineCollection({
  // The set of groups is fixed: a file outside it fails the build.
  loader: withFixedSet(
    glob({ pattern: '*.{yaml,yml}', base: './src/content/settings' }),
    {
      collection: 'settings',
      folder: 'src/content/settings',
      allowed: [...REQUIRED_SETTINGS_DOCUMENTS, ...OPTIONAL_SETTINGS_DOCUMENTS],
    },
  ),
  schema: settingsSchema(language),
});

// Information pages: one Markdown file each, at /info/<file name>/. Always local files, like the page copy.
const info = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/info' }),
  schema: infoSchema(language),
});

export const collections = {
  products,
  categories,
  info,
  pages,
  settings,
};
