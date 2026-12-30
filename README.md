# BioFitPro EC

Tienda en línea de BioFitPro EC: nutrición deportiva y suplementos, Quito, Ecuador. Astro 7 + Tailwind CSS v4, static output, Spanish only, prices in USD. Orders go out by WhatsApp.

Started from the `astro-njx-store-template` (branch `main`, commit `546b0140701fd3c85167e09194cd3cb5235d2ebd`, PR #1 merge) and now its own project. The template's own README is kept as [docs/template-README.md](docs/template-README.md).

## Run it

You need Node 26 (see `.node-version`) and git.

```sh
npm install
git config core.hooksPath .githooks
npm run dev
```

The pre-commit hook needs Gitleaks: `winget install Gitleaks.Gitleaks`. More in [docs/development.md](docs/development.md).

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Static build into `dist/` |
| `npm run check` | Fast quality gates. `-- --e2e` adds the browser suites. |
| `npx vitest run <file>` | Tests of one file |

## Environment variables

Set them in your shell, or in the build variables of the host (the Cloudflare Worker's build settings). The table below lists the variables you set.

| Variable | Values | Default | What it does |
| --- | --- | --- | --- |
| `SITE_URL` | The public `https` address of the store | `https://biofitpro-store.pages.dev` | Sitemap, `robots.txt` and share tags. `astro.config.mjs` reads it from the process environment, so set it where the build runs. |
| `COMMERCE_PROVIDER` | `content` or `shopify` | `content` | Where the catalog comes from. See [Switch the providers](#switch-the-providers). |
| `CHECKOUT_PROVIDER` | `whatsapp`, `shopify` or `none` | `whatsapp`, or `shopify` when `COMMERCE_PROVIDER=shopify` | How the cart becomes an order. |
| `PUBLIC_SHOPIFY_DOMAIN` | `your-store.myshopify.com` | empty | Shopify store. Needed with `COMMERCE_PROVIDER=shopify`. |
| `PUBLIC_SHOPIFY_STOREFRONT_TOKEN` | The Storefront API token (a public token) | empty | Needed with `COMMERCE_PROVIDER=shopify`. |
| `BIOFITPRO_PHOTOS` | A folder of product photos | none | Photos folder for the catalog import, instead of `--photos`. |

The store runs as a Cloudflare Worker that serves the static site, at `https://biofitproec.zirqi.com`. `wrangler.jsonc` holds the Worker's name, the `dist` folder, the custom domain and the 404 page. Build settings in the Cloudflare dashboard: build command `npm run build`, deploy command `npx wrangler deploy`, preview command `npx wrangler versions upload`, Node 26 (`.node-version`). The Worker's name in the dashboard must match `name` in `wrangler.jsonc`.

## Content layout

Each folder in `src/content/` is a collection. Keys are in English. Values and CMS labels are in Spanish.

| Folder | Holds | One file per |
| --- | --- | --- |
| `products/` | The catalog. The Markdown body is the product description. | Product. The file name is the handle: `/producto/<handle>/`. |
| `categories/` | Categories and their SKU code. | Category. The file name is the handle: `/tienda/<handle>/`. |
| `info/` | Information pages; the Markdown body is the text of the page. | Page. The file name is the address: `/info/<file name>/`. |
| `pages/` | Copy of each page: `home`, `about`, `contacts`, `collection`, `product`, `search`, `not-found`, `info`. | Page. `template` must match the file name. |
| `settings/` | Store data and shell copy: `store`, `whatsapp`, `site`, `announcement`, `header`, `footer`, `nav-drawer`, `cart`, `product-card`, `search`. | Group. `kind` must match the file name. |

Other data and assets:

- `src/data/settings/sku.json`: the SKU prefix and the minimum number of digits.
- `src/assets/`: images. Product photos are in `products/<handle>.webp`, site images in `site/`. Content refers to them by a relative path.
- `src/content.config.ts` declares the collections. Their schemas are in `src/lib/`.

The field-by-field reference, with the Spanish CMS labels, is [docs/content-model.md](docs/content-model.md).

## SKU rules

- Format: `BFP-<CATEGORY CODE>-<NUMBER>`, for example `BFP-PRO-001`. The prefix `BFP` and the minimum of 3 digits are in `src/data/settings/sku.json`.
- The category code is 2 to 5 capital letters or digits. It is the category's `skuCode`, and the category's products must use it.
- A variant's SKU may add a suffix (`BFP-PRO-001-CHOC`); a variant without one uses the product's SKU. The imported catalog gives a suffix to every flavor or option.
- Each SKU is unique in the catalog. The build checks the SKUs.
- SKUs are optional: the site fills an empty one from the file name, and checks only the ones you write.
- `npm run sku:next -- PRO` prints the next free SKU for the code `PRO`. Without a code, it lists every code and its next SKU.
- Changing the prefix invalidates every existing SKU.

## Add a product

1. Pick the category. A SKU is optional; for one, run `npm run sku:next -- <CODE>`.
2. Put the photo in `src/assets/products/<handle>.webp`.
3. Create `src/content/products/<handle>.md`. Copy an existing file, such as `berberina.md`, and change it. The frontmatter holds `title`, `images`, `variants` (each with a `price`) and `categories`; only `images` may be left out. The Markdown below it is the description.
4. Run `npm run build`.

Notes:

- Each variant has its own `price`, with `amount` and `currency: "USD"`. A local product must not have a product-level `price`: the CMS form shows no such field, and the build fails on one in a file.
- A variant `id` must be unique and may be left empty (see [docs/content-model.md](docs/content-model.md)). Do not change a written one once there are orders.
- In the CMS, the same fields are in the `products` collection.

## Catalog import and the CMS

`npm run import:catalog -- --photos <folder>` builds the products and categories from `docs/handoff/catalog/products.json`. Pass `--catalog <file>` to use another file.

**Who owns the catalog is set in `scripts/import-catalog.config.json`**, in `catalogSource`. It is a committed file, not a CMS setting, so editors cannot change it. A missing file, or any value but `"cms"` or `"import"`, is an error.

- **`"cms"` (the value now).** The products and categories are edited in the CMS. The import stops before it writes or deletes anything, and says so. Without the stop it would delete every `.md`, `.yaml` and `.webp` file in the product, category and photo folders that it did not write (including products and categories added in the CMS), and rewrite the files it does write (overwriting CMS edits).
- **`"import"`.** The import runs as before, to seed or reset the catalog from the handoff file.

To switch the source, change `catalogSource` in that file and commit it.

To replace the CMS content once while the source is `"cms"`, pass `--overwrite-cms-edits`. It first prints the files it will write, copy and delete, then runs. Pass `--dry-run` as well to see that list and write nothing.

- `--dry-run` works in both modes: it prints the list and writes nothing (and needs no clean git tree).
- A run that writes refuses to start when git has uncommitted changes, unless you pass `--force`.

## Switch the providers

**Catalog.** `COMMERCE_PROVIDER=content` (the default) reads the files in `src/content/`, which the CMS edits too. `COMMERCE_PROVIDER=shopify` reads the catalog from Shopify at build time. Set `PUBLIC_SHOPIFY_DOMAIN` and `PUBLIC_SHOPIFY_STOREFRONT_TOKEN`. With `shopify`, the product and category files are not used.

**Checkout.** `CHECKOUT_PROVIDER=whatsapp` (the default with `content`) opens a WhatsApp message with the order, sent to the number in `phone`. `CHECKOUT_PROVIDER=shopify` uses Shopify's checkout, and is an error without `COMMERCE_PROVIDER=shopify`. `CHECKOUT_PROVIDER=none` shows that checkout is not available.

**WhatsApp number.** Orders go to the store's phone, `phone` in `src/content/settings/store.yaml`, unless `phone` in `src/content/settings/whatsapp.yaml` names another number. Both can be changed in the CMS. Use digits only, country code first, 8 to 15 digits. Every WhatsApp link is built from this value, except on staging and branch previews, where they open the test number `593986424406`; a build of `main` with the test number fails.

## Home page sections

The home page (Inicio) is a list of sections in `sections` in `src/content/pages/home.yaml`. The sections show in list order. Each one has a `type`, and can have `hidden` and `anchor`. The types are `hero`, `categories`, `featured`, `howToOrder`, `goals`, `combos`, `faq`, `offers` and `social`. The footer and help links go to the section with the anchor `preguntas`, so keep that anchor on the FAQ section.

To add a section type:

1. Add its schema as a `z.object` that starts with `section('<type>')`, and add it to the page's `z.discriminatedUnion('type', [...])` list. A type every page may use goes in the `shared` list of `src/lib/pages/schemas/sections.ts`; a type of one page goes in that page's schema (`schemas/home.ts`, `schemas/about.ts`).
2. Add its catalog data to `CatalogData` in `src/lib/pages/sections.ts` (use `NoData` if it takes nothing from the catalog), and add a case to `withCatalog()`.
3. Write the component in `src/components/home/`, and add it to `COMPONENTS` in `src/components/sections/SectionList.astro`. The `satisfies` check fails until you do.
4. Add the section to the page's file in `src/content/pages/`.
5. Cover it with tests in `src/lib/pages/sections.test.ts` and the page schema's test, and update the page's table in `docs/content-model.md`.

## Rebrand

Colors, fonts, the logo and the favicon are set in one place each. See [docs/theming.md](docs/theming.md). The store name is `name` in `src/content/settings/site.yaml`.

## Run the CMS

The CMS is AnangkeCMS. It is a separate repository. Its config for this site (the preview site config and `cms.config.ts`) lives in that repository, not here.

Follow `docs/own-site.md` in the AnangkeCMS repository. In short:

1. In the CMS repository, run `npm ci`, then `npm run site:deps -- <path to this repo>`.
2. Create the preview site config and `cms.config.ts`, as the guide says.
3. Run `npm run doctor`, then `npm start`.

The CMS form labels are in Spanish. [docs/content-model.md](docs/content-model.md) lists each field with its label in the column *Etiqueta (ES)*. That table is the master.

A publish in the CMS pushes one commit to the branch set in its site config (`main` here), never forced and without a pull request. The host deploys from `main`.

Run `site:deps` again after every `npm ci` in the CMS repository (`npm ci` removes what it added). The CMS clones this repo's remote, so push your commits before the first start. It needs Chrome, Edge or Brave, and ports 4400 and 4401 free.

## Checks and rules

- Run `npm run check` before you push. Run `npx vitest run <file>` for the tests of each file you changed.
- Comments must not name task ids or internal documents. `npm run check:comments` checks this.
- One task, one branch, one worktree, one pull request. Never commit to `main` (CMS publishes are the exception). Details are in [docs/development.md](docs/development.md#worktrees).

## Docs

- [docs/content-model.md](docs/content-model.md): every field, with its Spanish label
- [docs/theming.md](docs/theming.md): colors, fonts, logo, rebrand
- [docs/development.md](docs/development.md): rules, checks, worktrees
- [docs/decisions.md](docs/decisions.md): why things are as they are
- [docs/store-and-core.md](docs/store-and-core.md): what belongs to a store, and what is core
- [AGENTS.md](AGENTS.md): for coding agents
