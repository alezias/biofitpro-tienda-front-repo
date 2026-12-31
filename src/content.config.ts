import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import skuSettings from './data/settings/sku.json';
import { commerceProviderName } from './lib/commerce/env';
import { catalogSchemas } from './lib/commerce/schema';
import { withSkuCheck } from './lib/commerce/sku-check-loader';
import type { CatalogSource } from './lib/commerce/source';
import { remoteSource } from './lib/commerce/sources';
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

// The language of the field labels, help and messages a CMS shows (CMS_LANGUAGE), read once here.
const language = contentLanguage();

/** The catalog kept in this repository: a file per product and per category. */
const localSource: CatalogSource = {
  loader: (kind) =>
    kind === 'products'
      ? glob({ pattern: '**/*.md', base: './src/content/products' })
      : glob({
          pattern: '**/*.{yaml,yml,json}',
          base: './src/content/categories',
        }),
  schema: (image) => ({
    imageSrc: image(),
    categoryRef: reference('categories'),
    sku: skuSettings,
    priceSource: 'variants',
  }),
  skuRules: { format: true, categoriesDir: 'src/content/categories' },
  pageLinks: {
    product: reference('products'),
    category: reference('categories'),
  },
};

// COMMERCE_PROVIDER names a remote source, or the files of this repository fill the catalog.
const catalog = remoteSource(commerceProviderName()) ?? localSource;

const products = defineCollection({
  // The SKU checks need the whole catalog, so they run once the collection has loaded.
  loader: withSkuCheck(catalog.loader('products'), {
    settings: skuSettings,
    ...catalog.skuRules,
    language,
  }),
  schema: ({ image }) =>
    catalogSchemas({ ...catalog.schema(image), language }).product,
});

const categories = defineCollection({
  loader: catalog.loader('categories'),
  schema: ({ image }) =>
    catalogSchemas({ ...catalog.schema(image), language }).category,
});

// Page copy: always local files, whichever source fills the catalog.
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
  schema: ({ image }) => pagesSchema(image, language, catalog.pageLinks),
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
