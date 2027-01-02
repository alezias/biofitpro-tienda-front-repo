# Store and core

Which files belong to a store (BioFitPro, and the demo store Madrugal in `demo/`), which are core and shared by every store, and which names and addresses still point to BioFitPro. Each path below exists in the repository.

## Store files

A store changes these files. The rest of the repository is core.

| Path | What it holds |
| --- | --- |
| `src/content/` | The site text in Spanish: pages, settings, categories, products, information pages (`src/content/info/`, any number of them). Every file of `src/content/pages/` and `src/content/settings/` must exist, or the build fails, except `src/content/settings/analytics.yaml`: without it the site has no analytics (Madrugal has none) |
| `src/assets/` | Pictures: product photos, site photos, the logo `src/assets/site/logo.png`, the optional dark logo (`src/assets/site/logo-dark.png`; BioFitPro has none, the demo has one at `demo/src/assets/site/logo-dark.png`), the Instagram and TikTok screenshots, and their credits (`src/assets/site/CREDITS.md`, `src/assets/site/tiktok/README.md`) |
| `src/data/settings/sku.json` | The SKU prefix and the minimum number of digits |
| `src/styles/theme.css` | The theme: colors, font names, sizes, corners, photo style. The other files in `src/styles/` are core |
| `public/` icons | `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` |
| `wrangler.jsonc` | The store's Worker: its name, its address, the `dist` folder, the 404 page |
| `demo/` | A second store, for the demo build. `scripts/build-demo.ts` lists what it may hold: the folders above and `demo/wrangler.jsonc` |

`public/fonts/` and `public/_headers` (the cache rules) are not replaced by the demo: its build uses the store's copies (`scripts/lib/demo-checks.ts`). A store with other fonts changes these files too.

## Core

Everything else: the rest of `src/` (components, layouts, pages, `src/lib/`, the other styles), `scripts/`, `tooling/`, `test/`, `.github/`, `.githooks/`, `docs/`, `anangke.json` (the CMS contract, shared by the stores), `astro.config.mjs` and `package.json`. Shopify is a module of the core that comes off: [catalog-sources.md](catalog-sources.md).

## Names and addresses

A new store changes its names and addresses in one module, `src/lib/store-names.ts`: the four keys of the data the site saves in the browser, each under the prefix `biofitpro-` (an existing store keeps their values, see below), the placeholder address (`astro.config.mjs`, used when `SITE_URL` is not set), the live address (`scripts/lighthouse.ts`), the demo's address (`scripts/build-demo.ts`) and the project name (`tooling/project.config.ts`, which also names the worktree folder).

The files below cannot import that module, so a new store changes them by hand. These are BioFitPro's. Each one was found by search and checked in its file.

**Package, Worker, repository**

- `package.json`: the name `biofitpro-store`, the description, the repository URL.
- `wrangler.jsonc`: the Worker `biofitpro-store` and the route `biofitproec.zirqi.com`. The name must match the Worker in Cloudflare, or the build fails.
- `demo/wrangler.jsonc`: the Worker `madrugal-demo` and the route `madrugal.zirqi.com`. Its name must match the Worker in Cloudflare too.
- `tooling/security/gitleaks.toml`: the title `biofitpro-store`.
- `.github/workflows/ci.yml`, `mutation-branch.yml`, `mutation-full.yml`: the commit author `biofitpro-store CI`.
- `.devtemplate.json`: the name, title, description and repository of this project.
- `README.md`: the title, the description, the Worker address, the catalog paragraph.

**Test phone in code**

- `src/lib/settings/whatsapp-phone.ts`: `TEST_WHATSAPP_PHONE`, the number that gets the orders sent from a preview (a branch build or the CMS preview) when `testPhone` of `settings/whatsapp` is empty. A production build that resolves to it fails, and so does one whose store `phone` is it (`assertLiveStorePhone`).

**The demo check**

- `scripts/lib/demo-checks.ts`: `STORE_NAME`, the BioFitPro name that the demo build refuses to find in the demo site.

**Examples in the CMS help**

Only examples, but the editor reads them as the store's own:

- `src/lib/settings/schemas/site.ts`: "Nosotros — BioFitPro" (the title separator help, in Spanish and English).
- `src/lib/commerce/schema.ts`: the SKUs `BFP-PRO-001` and `BFP-PRO-001-CHOC`, and the brand "Monverd".
- `src/lib/settings/schemas/search.ts`: "proteína" as a popular search.
- `src/lib/settings/schemas/store.ts`: "Quito" as the city, "café en grano" as what the store sells.
- `src/lib/pages/schemas/product.ts`: "Quito: mismo día" as a delivery promise.
- `src/lib/content-messages.ts`: "EC para Ecuador" for the country code, and "593…" for the phone.
- `src/lib/settings/schemas/store.ts` and `whatsapp.ts`: "593…" in the phone help.

**Country, currency and phone format in core code**

Not names, but fixed for one market. `src/lib/locale.ts` holds them all: the country (`REGION`), the currency (`CURRENCY`, and its sign `CURRENCY_SIGN` for prices), the number format of prices (`MONEY_LOCALE`) and the local phone format (`PHONE_CODE`, `PHONE_LOCAL_DIGITS`, `PHONE_TRUNK`). The price functions in `src/lib/money.ts`, the analytics items, the cart totals, the catalog schema's default currency and the WhatsApp number format read them from there. A store in another country changes that file and its texts in `src/content/`. Other matches of "USD", "EC" or "593" in core code are help examples (above), the test phone (`src/lib/settings/whatsapp-phone.ts`) and the browser locale of the tests (`tooling/playwright.config.ts`). `anangke.json` is fixed to the page route `/tienda/combos/`.

**Spanish text in core code**

- `src/lib/content-defaults.ts`: the Spanish defaults of the hidden texts and switches that a store file may leave out, grouped by document. A store in another language writes those values in its files, or changes this file.

## Tests that expect BioFitPro's catalog or icons

Method, on 2026-12-30: the unit tests (`npx vitest run`) ran with the repository's own files (185 files; 4,464 tests pass, 2 are skipped), then on a copy outside the repository with `demo/`'s `src/content`, `src/assets`, `src/data/settings/sku.json`, `src/styles/theme.css` and icons put over it, as `build-demo` does. The browser tests are listed below.

| Test | Expects | Madrugal |
| --- | --- | --- |
| `src/layouts/Layout.test.ts` (20 tests) | `src/content/settings/analytics.yaml`, which its settings mock reads from disk | fails: the file is missing |
| `src/lib/content-tokens.test.ts` | the same file | does not start |
| `src/lib/catalog/search-index-endpoint.test.ts` | 108 products | 18 |
| `src/lib/pages/schemas/home.test.ts` | nine home sections | eight |
| `src/lib/seo/brand.test.ts` | a `favicon.ico` with two sizes | three |
| `src/lib/site/logo.test.ts` | no dark logo for BioFitPro | Madrugal has `logo-dark.png` |

Result: 24 tests fail in five files, and one file does not start. The other 179 files pass, and so does `npm run check:astro`.

The browser tests (`test/e2e/`), run the same way: 103 pass and 14 fail, each because of the content (no brands, no offers section, 18 products, no footer link to the shipping question, a search for "proteina").

| Browser test | Failures | Why |
| --- | --- | --- |
| `test/e2e/faq-links.spec.ts` | 3 | no footer link to the shipping question; Madrugal links its page Envíos |
| `test/e2e/press.spec.ts` | 1 | the offers form |
| `test/e2e/search.spec.ts` | 3 | the search |
| `test/e2e/shop.spec.ts` | 1 | too few products for a second full page |
| `test/e2e/tienda-back.spec.ts` | 2 | too few products |
| `test/e2e/no-javascript.spec.ts` | 1 | brands |
| `test/e2e/phone-back.spec.ts` | 2 | the search |
| `test/e2e/phone-brands.spec.ts` | 1 | brands |

## Names that must not change

These keys hold visitors' data in their browser. Renaming one drops that data for every visitor: the cart, the saved orders or the chosen theme.

- `biofitpro-cart` (`CART_KEY`): the cart (`src/lib/cart.ts`).
- `biofitpro-orders` (`ORDERS_KEY`): the recent orders sent to WhatsApp (`src/lib/cart.ts`).
- `biofitpro-last-order` (`LEGACY_ORDER_KEY`): the single order kept before the list existed. The code reads it once and clears it.
- `biofitpro-theme` (`THEME_KEY`): the light or dark choice (`src/lib/ui/theme.ts`). The script in each page's head reads it before the first paint.

The four keys are defined in `src/lib/store-names.ts` (the theme key in `src/lib/theme-key.ts`, apart so that the theme button's script stays inside each page), and a unit test fixes their values as written text. If a key has to change, read the old key first, as `biofitpro-last-order` is handled, and remove it after the move. The end-to-end tests in `test/e2e/` and the demo checks in `scripts/lib/demo-checks.ts` read the keys from the module too.

The SKU prefix in `src/data/settings/sku.json` is data, not a name, but it has the same risk: changing it invalidates every existing SKU ([content-model.md](content-model.md)).
