> Template original (njx-store), kept for reference. It is not this repo's documentation: see [README.md](../README.md) and [docs/](README.md). Its defaults and file paths differ from this project.

# njx-store — free ecommerce theme for Astro

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/njbSaab/astro-njx-store) [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/njbSaab/astro-njx-store)

> Part of **[njX Astro Themes](https://njxui.dev/themes)** — ecommerce storefronts & landing pages by one author, free today, Pro versions on the way.

A complete, ready-to-ship online store built with **Astro 7 + Tailwind CSS v4**, wired for
**Shopify** out of the box and deployable to **Cloudflare Pages** (or any static host) in minutes.

**Live demo → [astro-njx-store.pages.dev](https://astro-njx-store.pages.dev)**
Everything in the demo — cart, checkout, search, favorites, dark mode — is this theme running on its bundled demo content.

![njx-store home page](submit-assets/home.png)

## What is this?

njx-store is a **static storefront**: Astro renders every page to plain HTML at build time,
so the site is fast by default and hosting is essentially free. Product data comes from a
pluggable provider — start with Markdown/YAML files in the repo (editable by hand or in a
git-based CMS), then flip one environment variable and the same pages build from your
**real Shopify store**, with Shopify's hosted checkout handling payments.

Use it when you want a fast custom storefront without running a server, paying for a
heavyweight theme, or building cart logic from scratch.

## Features

- 🛍 **Full store flow** — home, collections with client-side filters & sorting, product pages
  with variants, gallery + lightbox, related products
- 🛒 **Working cart** — persistent (localStorage), quick-add from product cards, quantity
  controls, line remove, clear all; hands off to Shopify's hosted checkout
- 🔌 **Two data providers, one switch** — `COMMERCE_PROVIDER=content` (Markdown/YAML content
  collections, no accounts needed) or `shopify` (live products over the Storefront API)
- ✍️ **CMS-ready** — catalog and page copy are Astro content collections, shell copy is plain
  JSON: a git-based CMS such as AnangkeCMS edits them with forms and a live preview
- 🔎 **Instant search** — inline index, opens with `/`, zero network requests
- ❤️ **Favorites** — heart any product, badge counter, dedicated `/favorites` page
- 🌗 **Light & dark theme** — one click, no flash on reload
- 📄 **18 pages total** — about, contacts, FAQ, account (sign in / create account UI),
  privacy, terms, honest 404
- 📱 **Responsive** — floating card header/footer, drawer cart & menu on mobile
- 📝 **All copy in content files** — rebrand every text on the site without touching markup
- ⚡️ **Zero client framework** — a few small vanilla scripts; no React/Vue/hydration cost

| Light | Dark |
| --- | --- |
| ![Light theme](submit-assets/collection.png) | ![Dark theme](submit-assets/dark.png) |

## Quick start

```bash
git clone https://github.com/njbSaab/astro-njx-store.git my-store
cd my-store
npm install
cp .env.example .env        # defaults to COMMERCE_PROVIDER=content
npm run dev                 # http://localhost:4321
```

That's it — the store runs on the demo catalog in `src/content/`. Edit a product file in
`src/content/products/` to see your own products immediately.

## Data providers

The pages never talk to a backend directly: they call `commerce.*` from `src/lib/commerce/`
(`listProducts`, `getProduct`, `listCollections`, `getCollection`, `checkoutUrl`). The catalog
always comes from two Astro content collections, `products` and `categories`, with one shared
schema (`src/lib/commerce/schema.ts`). `COMMERCE_PROVIDER` decides what fills them:

| `COMMERCE_PROVIDER` | Catalog source |
| --- | --- |
| `content` (default) | `glob()` over `src/content/products/*.md` and `src/content/categories/*.yaml` |
| `shopify` | a [Content Loader API](https://docs.astro.build/en/reference/content-loader-reference/) loader (`src/lib/commerce/shopify-loader.ts`) that fetches the Storefront API at build time |

The old value `mock` is read as `content`.

### Checkout

Checkout is runtime code, never content, and is chosen separately with `CHECKOUT_PROVIDER`:

| `CHECKOUT_PROVIDER` | What the cart's Checkout button does |
| --- | --- |
| `shopify` (default with `COMMERCE_PROVIDER=shopify`) | creates a Shopify cart and opens the hosted checkout (`src/lib/commerce/shopify.ts`). Needs the Shopify catalog: the build fails with the content catalog, whose variant ids Shopify doesn't know. |
| `whatsapp` | opens WhatsApp (`wa.me`) in a new tab with the order prefilled (`src/lib/checkout/whatsapp.ts`). Works with either catalog. |
| `none` (default with `COMMERCE_PROVIDER=content`) | shows the demo "thanks" modal |

**WhatsApp settings** live in `src/data/settings/whatsapp.json`, a content file the CMS edits
like the shell copy:

- `phone`: the store's number in international format (`+593 99 123 4567`; only the digits
  are used). While it is empty, Checkout shows `missingPhoneMessage` instead of opening WhatsApp.
- `header`, `footer`: first and last lines of the message.
- `lineTemplate`: one line per cart item, with `{qty}` `{title}` `{variant}` `{sku}`
  `{unitPrice}` `{lineTotal}`. Each line starts with `- ` and ends with the code, without the word SKU. `lineTemplateNoVariant` replaces it for single-variant
  products (variant "Default").
- `totalTemplate`: the order total, `{total}`.

With the defaults, a cart of two M tees and one cable set gives:

```
Hi! I'd like to order:
- 2 × Ship It Tee (M) — $64.00 · NJX-APP-001-M
- 1 × Cable Taco Set — $19.00 · NJX-DSK-003
Total: $83.00
Thanks!
```

`npm run test:whatsapp` tests the message builder.

## Content layout

Every field of every collection, settings file and copy file, with its explanation and its
Spanish CMS label, is in [docs/content-model.md](content-model.md) (the master glossary).

```
src/content/
├── products/<handle>.md       # one product: frontmatter (price, variants, images, categories…)
│                              # + Markdown body = the description
├── categories/<handle>.yaml   # one collection: title, description, image, order
└── pages/<page>.yaml          # copy of one page: home, about, faq, product, collection, …
src/data/components/*.json     # shell copy: header, footer, cart, search, announcement…
src/assets/products/           # product & category images (optimized through image())
src/assets/pages/              # page images
```

- The file name is the URL handle: `src/content/products/ship-it-tee.md` → `/products/ship-it-tee`.
- `categories` in a product references category files by handle.
- `order` (optional, lower first) sorts products and categories; without it, file name order.
- `sku` is required on every product and on every variant. See **SKUs** below.
- **Internal fields, CMS only:** `reviewNote` (text, for editors to flag catalog discrepancies,
  e.g. a combo photo showing an item the list omits) and `catalogPage` (the page of the source
  catalog). They appear in the CMS form but are never rendered on the site: `toProduct()` in
  `src/lib/commerce/content.ts` leaves them out of the `Product` the pages receive. Keep it that
  way when adding code that reads entries directly.
- Images are paths relative to the content file, e.g. `../../assets/products/ship-it-tee.jpg`.
- Page files form one `pages` collection. Each file's `template` field names its page and
  selects that page's schema (a discriminated union, `src/lib/pages/schema.ts`); keep it equal
  to the file name. Pages read their copy with `getPage('home')` from `src/lib/pages`, typed
  for that page. Fields ending in `Html` are
  injected as HTML; `{n}` / `{title}` in a string are placeholders the page fills in.
- `src/constants/components.ts` only re-exports the JSON files under their old names.

**SKUs.** Format: `<PREFIX>-<CATEGORY CODE>-<NUMBER>`, and for a variant optionally
`-<SUFFIX>`: `NJX-APP-001` is the Ship It Tee, `NJX-APP-001-M` its M variant.

- `PREFIX` and the minimum number of digits are in `src/data/settings/sku.json`
  (`{ "prefix": "NJX", "minDigits": 3 }`; a store sets its own, e.g. `BFP`).
- The category code is the category's `skuCode` (2–5 capitals or digits) in
  `src/content/categories/<handle>.yaml`. A product's SKU must use the code of one of its categories.
- A variant's SKU is its product's SKU, with or without a suffix. Without one, it is the
  product's only variant (single-variant products).
- No two products or variants may share a SKU.

The schema checks the format of each file (the CMS shows the message on the field); once the
products load (`src/lib/commerce/sku-check-loader.ts`), the build checks the whole catalog and fails with every problem, naming both entries and the next
free SKU, e.g. `SKU "NJX-APP-002" is used by product deep-work-hoodie and product cable-taco-set.
Next free: NJX-APP-004.` `npm run sku:next -- APP` prints the next free SKU of a category
(`npm run sku:next` lists all codes). With Shopify, SKUs come from Shopify (a variant without
one uses its id; the product takes its first variant's) and only duplicates are checked.
Cart lines carry the variant SKU (`CartLine.sku`) for the WhatsApp order message.

**Migrating a single-file catalog.** `npm run split-catalog -- path/to/catalog.json` splits a
`{ collections: [...], products: [...] }` file (the shape of the old `mock-catalog.json`) into
one file per product and per category, and copies their images from `public/` to
`src/assets/products/`. Existing files are kept unless you pass `--force`. SKUs are copied
from the source; where it has none, they are derived from the ids and will not pass the format
check: add each category's `skuCode` and assign SKUs with `npm run sku:next`.

## Edit content with AnangkeCMS

[AnangkeCMS](https://github.com/alezias/AnangkeCMS) is a local, git-based visual editor for
Astro sites: it lists the documents of every `glob()`/`file()` collection and every JSON file
that components import, shows the real page as a live preview, and publishes your edits as
one git commit. With `COMMERCE_PROVIDER=content` (the default, and what the CMS builds with)
it edits products, categories, page copy and shell copy. With `shopify` the catalog comes
from Shopify and is edited there; page and shell copy stay editable.

The steps below follow the CMS's own guide (`docs/own-site.md` in the AnangkeCMS repo). Run
them from the AnangkeCMS folder, with this store checked out next to it and pushed to its
git remote. Below, `njx-store` is the site name and `../my-store` the store's folder.

1. Install the packages the store needs into the CMS workspace (again after every `npm ci`):

   ```sh
   npm ci
   npm run site:deps -- "../my-store"
   ```

2. Create `preview-render-server/sites/njx-store.config.ts`:

   ```ts
   import type { SiteConfig } from '../src/types.ts';

   export default {
     root: '../../../my-store', // used only when the preview server runs on its own
     regions: {},
     body: { products: 'shown' }, // the product page shows the Markdown body
     port: 4401,
   } satisfies SiteConfig;
   ```

3. Create `cms.config.ts` at the root of the AnangkeCMS repo:

   ```ts
   export default {
     site: 'njx-store',
     remote: 'git@github.com:OWNER/my-store.git',
     branch: 'main',
     previewSiteConfig: 'preview-render-server/sites/njx-store.config.ts',
     origins: { cms: 'http://cms.localhost:4400', preview: 'http://preview.localhost:4401' },
     publish: { buildCheck: 'auto' },
     // Optional: put uploads next to the product photos instead of src/assets/uploads.
     // media: { folder: 'src/assets/products' },
   };
   ```

4. Check git access, then start: `git ls-remote <remote>`, `npm run doctor`, `npm start`, and
   open **http://cms.localhost:4400/**. Follow the store's links in the preview to a product;
   the side panel lists the documents that page reads. Save makes a commit on the CMS's own
   clone; **Publish** pushes one commit to `branch`.

Template rules that keep it CMS-friendly: dynamic routes load their entry by `Astro.params`
at render time (not from `getStaticPaths` props), so the preview can show drafts; render code
never validates content (whole-catalog checks run in the products loader), because the CMS
renders pages with placeholder values to map text to fields. A client `<script>` may import a
JSON file, but it gets the published values, not drafts; copy from content collections is passed
in `data-*` attributes, since `astro:content` does not run in the browser.

## Connect your Shopify store

1. In Shopify admin: **Settings → Apps and sales channels → Develop apps → Create an app.**
2. Give it the *Storefront API* scopes (unauthenticated read products/collections/checkouts).
3. Install the app and copy the **Storefront API access token** (this token is public-safe).
4. Update `.env`:

```bash
COMMERCE_PROVIDER=shopify
PUBLIC_SHOPIFY_DOMAIN=your-store.myshopify.com
PUBLIC_SHOPIFY_STOREFRONT_TOKEN=xxxxxxxxxxxxxxxx
```

5. `npm run build` — the Shopify loader fills the `products` and `categories` collections from
   your live catalog (all pages of it), and the cart button creates a real Shopify cart and
   redirects to your hosted checkout. Page copy still comes from `src/content/pages/`.

No store yet? `npm run test:shopify` builds the site in shopify mode against a local fixture
server (`test/fixtures/shopify/`) and checks the pages it produces.
`SHOPIFY_STOREFRONT_ENDPOINT` overrides the full GraphQL URL (tests, proxies).

To add another backend (WooCommerce, Medusa, your own API), write a content loader that maps
it into the same schema — the pages don't change.

## Deploy

Any static host works. For Cloudflare Pages:

```bash
npm run build
npx wrangler pages deploy dist --project-name my-store
```

Set the same env vars in your host's dashboard for CI builds. The whole store fits
comfortably in Cloudflare's free tier.

## Make it yours

- **All copy in content files** — every piece of text on the site lives in
  `src/data/components/*.json` (header, footer, drawers, cart, search) and
  `src/content/pages/*.yaml` (home, about, FAQ, product page, …). Rebrand the whole store —
  name, links, announcements, FAQ answers, legal pages — without touching a single component.
- **Brand & colors** — design tokens in `src/styles/global.css` (`@theme` block, dark
  overrides in `.dark`). Swap the two logo files in `public/logo/`.
- **Catalog** — `src/content/products/` and `src/content/categories/` + photos in `src/assets/products/`, or connect Shopify.
- **Layout & sections** — plain `.astro` files: header/footer/drawers in
  `src/layouts/Layout.astro`, one file per page in `src/pages/`.

## Project structure

```
src/
├── content.config.ts           # products, categories and pages collections
├── content/                    # products/*.md, categories/*.yaml, pages/*.yaml
├── assets/                     # product, category and page images
├── data/components/*.json      # all copy for the shell: header, footer, cart, search…
├── data/settings/whatsapp.json # WhatsApp checkout: store number and message templates
├── data/settings/sku.json      # SKU prefix and number width
├── constants/components.ts     # re-exports the shell copy JSON
├── layouts/Layout.astro        # header, footer, cart/nav drawers, search
├── components/ProductCard.astro
├── lib/
│   ├── commerce/               # provider interface, content provider, schema,
│   │                           # Shopify client + content loader, SKU rules (sku.ts)
│   ├── checkout/whatsapp.ts    # WhatsApp order message + wa.me link (browser-safe)
│   ├── pages/                  # page-copy schemas + getPage()
│   ├── cart.ts                 # persistent cart (nanostores)
│   └── favorites.ts            # persistent favorites
└── pages/                      # index, collections/, products/, about, faq, …
scripts/
├── split-catalog.mjs           # one-off: single JSON catalog → content files
├── sku-next.mjs                # npm run sku:next -- <CODE>: next free SKU of a category
├── test-sku.mjs                # SKU rule tests
├── test-shopify-fixture.mjs    # shopify-mode build against a local fixture API
└── test-whatsapp.mjs           # WhatsApp message builder tests
```

## Lite vs Pro

This is **njx-store Lite** — free, MIT-licensed, complete and production-usable.
**Pro** (extended sections, more page templates and priority support) is on the way —
[watch the repo](https://github.com/njbSaab/astro-njx-store) to get notified.

## Credits

Made by [njX](https://njxui.dev) — also the author of [njx-ui](https://njxui.dev), a
classless-friendly CSS library for landings. Product photos: [Unsplash](https://unsplash.com).

If this theme saves you time, a ⭐️ on GitHub genuinely helps it reach more people.
