# Refactor audit, 2026-12-19

Read-only audit of `src/` at `66472b5` against the five scenarios of Wave 20 (task 20.0a). Nothing in this file is built until the owner picks from section 8.

Method: every claim was checked in the code (`file:line` is at `66472b5`). The base template (`astro-njx-store-template`, `b2dcdc2`) and AnangkeCMS (`docs/own-site.md`, `docs/configuration.md`, `docs/preview-render-server.md`, `preview-render-server/sites/biofitpro.config.ts`) were read, not edited. Our `docs/content-model.md` stands in for the "content-model" doc the brief names: AnangkeCMS has no `docs/content-model.md` (its only copies are clones of site repos under `.cms/`). Tools run: `knip` (clean), `knip --production` (103 exports used only by tests, most of them deliberate test seams), `depcruise` (0 violations, 188 modules). No tests, no Stryker, no build.

## 1. Summary

- **The code is in better shape than the starting evidence suggests.** Copy is in YAML (no literal text node, `aria-label`, `alt`, `title` or `placeholder` in any `.astro` file), every schema field has a description and a test enforces it, the color guard covers `_rgba(`, and the cart model is checkout-neutral.
- **Two estimates in the Architect's evidence were off.** The legacy token renames touch **6 files (12 uses)**, not about 59. Literal type sizes are in **38 files (154 uses)**, not about 15. Also, the five named type tokens (`text-h1`, `text-h2`, `text-h3`, `text-price`, `text-price-lg`) are defined and **never used**: components write the same sizes as literals.
- **Cheap now (S, no overlap with 20.1a/20.1b):** delete the dead server checkout path (C1), use the type tokens that already exist (T1), bring the 404 page onto the brand and add `noindex` (T4), start the legacy-name renames (T3).
- **Cheap after 20.1a/20.1b (they hold `Layout.astro`, `CartDrawer.astro`, `src/lib/settings/**`, the search panel, the product page and the depcruise config):** one home for money formatting and cart totals (C2, C3), one locale source (L1), the store name by placeholder in messages (M1), a key-typed cart copy (M6), and two folders missing from the browser-safe rule (D10).
- **Not now, on a trigger:** the cart drawer checkout seam (C4, when a second checkout is real), a body type ramp (T2, when a theme changes type), the CMS-facing fixes (M2, M3, when the CMS connection starts).

Findings: 33 (checkout 5, theme 7, CMS 8, language 3, tidiness 10). Proposed tasks: 5 (section 8).

## 2. Ranked findings

Ranked by value for cost and risk. "Files" counts production files (tests in brackets). "When" says now, after a running task, or the trigger.

| Rank | Id | Scenario | Finding | Effort | Risk | When |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | C1 | Checkout | Dead server checkout path (`commerce.checkoutUrl`, second Shopify `cartCreate`) | S | Low | Now |
| 2 | T1 | Theme | Named type tokens exist and are unused; literal twins in 6 files | S | Low | Now (CartDrawer part after 20.1a) |
| 3 | T4 | Theme | 404 page still template-styled, no `noindex` | S | Low | Now |
| 4 | T3 | Theme | Legacy template token names: 12 uses in 6 files | S | Low | Staged: now, then with C2 and M1 |
| 5 | C2 | Checkout, language | Three money formatters; the main one lives in the WhatsApp module | S | Low | After 20.1a |
| 6 | C3 | Checkout | Cart sums written 5 times; totals live in a UI module | S | Low | After 20.1a, with C2 |
| 7 | L1 | Language | Locale in 5 literals, 4 spellings, 4 files | S | Low | After 20.1a (Layout part after 20.1b) |
| 8 | M1 | CMS | Store name typed out in 19 lines of copy; the 8 message lines cannot use `{store}` | S | Low | After 20.1b |
| 9 | M6 | CMS | `CartCopy` is `Record<string, string>` | S | Low | With C2 |
| 10 | D2 | Tidiness | Small dead code: `cartCount`, `cartTotal`, `data-provider`, `split-catalog.mjs` | S | Low | With C3, M1 |
| 11 | D3 | Tidiness | Theme storage key written twice | S | Low | With M1 |
| 12 | D6 | Tidiness | `docs/theming.md` says type comes from tokens | S | None | With M1 |
| 13 | D8 | Tidiness | Combos cap of 3 not stated in the schema | S | None | With M1 |
| 14 | M2 | CMS | CMS product form shows a `price` field the schema refuses | S | Medium | Trigger: CMS connection (3.4a) |
| 15 | M3 | CMS | Catalog import deletes CMS edits | S | Medium | Trigger: before the CMS goes live |
| 16 | C4 | Checkout | Checkout branch, Shopify env read and WhatsApp-only button inside the drawer script | M | Medium | Trigger: a second checkout is real |
| 17 | T2 | Theme | 154 literal type sizes, no UI type ramp | M | Medium | Trigger: a theme that changes type |
| 18 | D1 | Tidiness | `search-panel.ts` 821 lines; index loader shared from it | M | Low | Optional, after 20.1a |
| 19 | D10 | Tidiness | Browser-safe rule misses `src/lib/home/` and `src/lib/contact/` | S | Low | With L1 (20.2c) |
| 20 | D7 | Tidiness | `.astro` files are not type-checked or dependency-checked | S | Low | Owner: a new dev dependency |
| 21 | D5 | Tidiness | `docs/content-model.md` is the most-edited file (62 commits this month) | S | None | Trigger: 20.1a and 20.1b conflict on it |
| 22 | D4 | Tidiness | Settings schema is one 392-line file; page schemas are split | S | Low | Trigger: past about 500 lines, or a conflict |
| 23 | M7 | CMS | Script-built UI needs a reload in the CMS preview | – | – | CMS-side config, at 3.4a |
| 24 | T7 | Theme | Cart row classes pinned by exact-HTML tests | S | Low | Trigger: next cart-row restyle |
| – | C5, T5, T6, M4, M5, M8, L2, L3, D9 | – | Kept or closed with reason (sections 3 to 7) | – | – | – |

## 3. Scenario 1: another checkout

**Cost today.** A payment button or the dormant Shopify checkout reuses the cart state (`src/lib/cart.ts`), the line model (`CartLine`) and the saved orders (`LastOrder` is `ref`, `lines`, `createdAt`: nothing WhatsApp-specific). Adding a third provider touches about 8 files: `CartDrawer.astro` (button markup and click branch), `src/lib/commerce/env.ts` (provider name and checks), a new `src/lib/checkout/<provider>.ts` (+test), the cart settings schema and `cart.yaml` (a label per provider), `docs/content-model.md`, `README.md`, `docs/features.md`. Only `CartDrawer.astro` holds real logic, so no seam is worth adding before the provider exists (C4). A payment provider for a static Cloudflare site also needs a server function or a hosted payment link; that is outside this audit.

**Template intent.** The template chose the provider in one place (`src/lib/commerce/index.ts`) and ran checkout in the page script (template `src/layouts/Layout.astro:497-552`, Shopify `cartCreate` inline, neutral `bg-pine` button). We kept the provider module (on purpose), moved the drawer into `CartDrawer.astro` with its logic in `src/lib/ui/cart-view.ts` and `src/lib/checkout/` (on purpose: testable), and made the button WhatsApp-green (on purpose for this store). The template's `commerce.checkoutUrl` was never called there either: we inherited dead code (C1).

| Id | Finding and evidence | Cost today | Fix | Effort, risk | Files | When |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | **Dead server checkout path.** `commerce.checkoutUrl` (`src/lib/commerce/index.ts:28-34`) and `CommerceProvider.checkoutUrl` (`src/lib/commerce/types.ts:85-86`) have no caller outside `index.test.ts:58-63`; a static site cannot call them at runtime. Its Shopify branch calls `shopifyCheckoutUrl` in `src/lib/commerce/shopify.ts:229-258`, a second `cartCreate` next to the live one in `src/lib/checkout/shopify-cart.ts:28-58` (used by `CartDrawer.astro:243`). The `/connect-a-backend` route it returns does not exist. Inherited from the template (drift: fix). | Every change to the Shopify mutation is made twice; readers follow a path that never runs. | Delete `checkoutUrl` from the provider and its type, `shopifyCheckoutUrl` from `commerce/shopify.ts`, and their tests. Keep `providerName` and `checkoutProvider` (the layout uses `checkoutProvider`). | S, low | 3 (+2 tests) | Now |
| C2 | **Money formatting lives in the WhatsApp module, three ways.** `formatMoney` (`src/lib/checkout/whatsapp.ts:14-23`, `Intl` with `en-US`) is imported by `src/lib/ui/cart-view.ts:12`, `src/lib/ui/product-order.ts:17` and `src/components/product/ProductInfo.astro:10`. `usd` (`src/lib/catalog/card.ts:14-16`, `$` plus `toFixed(2)`) feeds 5 files (cards, Combos, both heroes, search). `thresholdText` (`src/lib/checkout/shipping.ts:14-17`, `$` and whole dollars) feeds 4. `en-US` is deliberate: it gives `$1,234.50`, `es-EC` gives `$1.234,50`. | A currency or format change touches 3 modules and up to 12 consumers; a second checkout imports money code from the WhatsApp module. | `src/lib/checkout/money.ts` (browser-safe folder, no depcruise change): `formatMoney` moved there; `usd` and `thresholdText` call it or sit beside it. Outputs stay identical (no product costs $1,000 or more, where `usd` and `formatMoney` would differ). | S, low | 6 to 8 (+4 tests) | After 20.1a (`ProductInfo.astro` and `product-order.ts` are its call sites) |
| C3 | **Cart sums written five times.** Subtotal: `src/lib/cart.ts:38` (`cartTotal`, test-only), `src/lib/ui/cart-view.ts:49-52`, `src/lib/checkout/whatsapp.ts:101` and `:144-147`; the `'USD'` fallback at `cart-view.ts:56`, `whatsapp.ts:53`, `:98`, `:143`. The one typed result, `cartTotals`, is in the UI module (`cart-view.ts:45-59`). | A second checkout needs totals and would import them from `cart-view.ts` or write a sixth copy. | `cartTotals` and a `lineTotal` helper move to `src/lib/checkout/totals.ts` (or `money.ts`); `whatsapp.ts` and `cart-view.ts` use them; delete `cartCount` and `cartTotal` from `cart.ts` (`knip --production` lists them as test-only). | S, low | 4 (+3 tests) | With C2 |
| C4 | **Checkout logic inside the drawer script.** `CartDrawer.astro:275-298` branches on the `data-checkout` string (the 2.5a open item); the Shopify branch reads `import.meta.env.PUBLIC_SHOPIFY_*` directly (`:244-245`) instead of `shopifyEnv()` (`src/lib/commerce/env.ts:57`); the button is WhatsApp-styled for every provider (`:114-121`, `bg-whatsapp` and the WhatsApp icon), so Shopify mode shows a green WhatsApp button; the 186-line script has no unit test (18.1a open: the two `openOrder` kinds are pinned by a browser check only). | Today one file. With a second provider: the riskiest file in the cart grows a third branch. 20.1a adds `order_sent` here too. | When real: move the script into `src/lib/ui/cart-drawer.ts` (`initCartDrawer(doc, deps)`, tested in happy-dom like the search box) and one `checkoutAction(provider)` table in `src/lib/checkout/` that returns open-tab, redirect or error; the button look and label per provider from the cart settings. | M, medium | 3 to 5 (+2 tests) | Trigger: a second checkout is real; after 20.1a |
| C5 | **Shopify checkout needs the Shopify catalog** (`src/lib/commerce/env.ts:42-48`): our content catalog has no Shopify variant ids. Template intent. | – | Keep: a payment button on our catalog is a new provider, not the dormant Shopify path. | – | – | Keep |

## 4. Scenario 2: a new visual theme

**Cost today.** Colors, radii, shadows and fonts are tokens in one file (`src/styles/global.css`: 74 lines of tokens in `@theme`, 46 in `.dark`), and the color guard (`src/lib/ui/color-literals.ts`) blocks literals. A palette or font swap touches `global.css`, `Layout.astro:99-105` (Google Fonts link and preload), `src/lib/seo/brand.ts` (theme colors, guarded by a test) and `public/` icons: 4 places, all listed in `docs/theming.md`. Type is the expensive part: 154 literal `text-[Npx]` in 38 files.

**Template intent.** The template used literal sizes (129 in its `.astro` files) and template color names (`paper`, `tile`, `muted`, `pine`). We added brand tokens and a type scale (from the design system) and kept the template names as aliases pointed at the brand (on purpose, as a bridge). The aliases outlived the bridge, and the type scale was never adopted (drift: fix).

| Id | Finding and evidence | Cost today | Fix | Effort, risk | Files | When |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | **Type tokens defined and unused.** `--text-h1/h2/h3/display/price/price-lg` (`global.css:106-121`) have 0 uses; only `text-eyebrow` is used (4). Their literal twins: `md:text-[48px] md:leading-[54px]` (`SectionHeading.astro:41`, `CategoryHeader.astro:34`) is `h1`; `md:text-[38px] md:leading-[44px]` (`SectionHeading.astro:42`) is `h2`; `text-[26px] leading-8` (`Goals.astro:43`, `CartDrawer.astro:30`) is `h3`; `md:text-[20px]` and `md:text-[36px]` (`Price.astro:19-20`) are `price` and `price-lg`. | A heading or price size change is 6 files instead of 1. | Use the tokens. Pitfall: a base `leading-*` class sets `--tw-leading`, which wins over the token's line height at `md:`; keep the `md:leading-*` or check the computed line height at 390 and 1440. Mobile sizes (30, 34 px) have no token; leave them. `SectionHeading.test.ts:42,57,62` pin the classes and change with it. | S, low | 5 now + `CartDrawer.astro` later (+1 test) | Now |
| T2 | **No UI type ramp.** 21 distinct literal sizes; the top four: `15px` ×52, `13px` ×29, `12px` ×14, `14px` ×11. Inherited from the template. `docs/theming.md:49` says components take type from the tokens (D6). | A theme with a different type ramp edits up to 38 files. | When real: 4 to 6 named UI sizes (body, small, caption, label) in `@theme`, a mechanical swap, computed-style check per page. | M, medium | up to 38 | Trigger: a theme that changes type sizes |
| T3 | **Legacy template token names: 12 uses in 6 files, not about 59.** `bg-tile` (`CartDrawer.astro:70-71`, `cart-view.ts:73-74,113`), `text-muted` (`NavDrawer.astro:45`, `ThemeToggle.astro:25`, `404.astro:24`), `bg-paper` (`Layout.astro:117`), `bg-pine`, `hover:bg-pine-deep`, `hover:bg-tile` (`404.astro:26-27`); aliases at `global.css:79-85` and `:172-177`; `--color-pine-soft` has no use. Each alias equals a brand token in both themes (`paper`=`surface`, `tile`=`plinth`, `muted`=`ink-muted`, `pine`=`primary`, `pine-soft`=`primary-soft`), except `pine-deep` in light (`#3d6323` against `primary-hover` `#37591f`, used only by the 404 hover). | A rebrand must keep 6 extra names in step (`docs/theming.md:30`). | Rename to the brand names (pixel-identical), then delete the aliases and the `theming.md` paragraph. Staged by file owner: `NavDrawer`, `ThemeToggle`, `404` now; `cart-view.ts` with C2; `CartDrawer`, `Layout`, `global.css` with M1. | S, low | 6 + `global.css` (+1 test) | Staged |
| T4 | **404 page is the template's.** `src/pages/404.astro:23-27`: `text-muted`, `bg-pine`, `rounded-md`, `text-white`, `font-extrabold`, `clamp()` heading, hand-made links instead of `Button`. No `noindex` (3.1a open), though `Layout` has the prop (`Layout.astro:37,83`). | Not themed with the rest; indexable. | `Button` (primary and secondary), brand tokens, `<Layout noindex>`. Looks change: the owner looks at it. | S, low | 1 | Now |
| T5 | Theme colors in `src/lib/seo/brand.ts` duplicate tokens; fonts in `global.css` and `Layout.astro`. | 4 places per rebrand, documented. | Keep: a test guards `brand.ts`; the steps are in `docs/theming.md`. | – | – | Keep |
| T6 | `global.css` is 451 lines: tokens plus reveal, print, FAQ and utility CSS. | – | Keep: one file is the documented single source for a rebrand. Split tokens out only if two themes must coexist in one build. | – | – | Keep |
| T7 | Cart rows are HTML strings with classes in `cart-view.ts:97-116`, pinned by two exact-HTML `lineHtml` tests (7.1a open). | A restyle of the rows breaks 2 tests. | Keep; when the rows are next restyled, assert the contract plus one snapshot. | S, low | 1 test | Trigger |

## 5. Scenario 3: everything editable in the CMS

**What AnangkeCMS needs, and where we stand.**

| CMS requirement (its docs) | Our state |
| --- | --- |
| Collections through `astro:content` with glob or file loaders | `products`, `categories`, `pages`, `settings`, all glob (`src/content.config.ts:14-81`). |
| A discriminated union at a collection root is supported | `pages` (on `template`) and `settings` (on `kind`); a nested union array (Inicio sections) was smoke-tested in 4.4a. |
| Build-time data must be named in `buildTimeFields` | Only `src/data/settings/sku.json` (`content.config.ts:4`), and the CMS's `sites/biofitpro.config.ts` names exactly that file. |
| Content read per render shows drafts without a rebuild | `getSettings` reads the entry per call (`src/lib/settings/index.ts:13-25`). |
| Client scripts see the built data, not a draft; component scripts do not rerun after a swap | The drawer and search scripts read `<body>` and component data attributes written at render, so a draft shows after "Reload preview" (M7). |
| Tailwind classes built from content are not styled | Accents and icons are enums mapped in code; no class is built from content. |

**Template intent.** The template kept shell copy and settings as JSON imports (`src/data/components/*.json`, `src/data/settings/*.json`). We moved them into a `settings` collection (4.1a, on purpose: the CMS overlay then works without a rebuild) and kept only `sku.json` as build-time JSON (on purpose: the content config reads it).

| Id | Finding and evidence | Cost today | Fix | Effort, risk | Files | When |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | **Store name typed out in copy** (4.3a open, still true). 19 lines in 5 files: messages in `whatsapp.yaml:3,5,7,13,14`, `home.yaml:146,153` (`orderTemplate`, `askMessage`), `contacts.yaml:12` (`prefill`); prose and picture text in `home.yaml:73-105` (8 alt texts), `contacts.yaml:42`, `about.yaml:9`, `site.yaml:5`. The messages cannot use `{store}` today: `getWhatsApp` returns the templates raw (`src/lib/settings/index.ts:28`) to every reader (`whatsappForBrowser`, `ContactForm.astro:81`, `Offers.astro:27`), and `ContactCards.astro:53`, `Faq.astro:19`, `Combos.astro:45` send their message fields raw. | A rename means 5 files and 19 edits in the CMS; a missed message ships the old name to WhatsApp. | Fill `{store}` once in `getWhatsApp()` (only the business values, so `{ref}`, `{qty}` and the rest stay for later fills), `fillStore` the three page messages, and write `{store}` in those 8 message lines. The prose and alt texts stay literal: describing the store and its pictures is the editor's job. Rendered text stays the same. | S, low | 4 code + 3 YAML (+1 test) | After 20.1b (`src/lib/settings/**` is 20.1a's) |
| M2 | **The CMS product form shows `price` and the schema refuses it** (4.6a open). `src/lib/commerce/schema.ts:220-222` refines `price === undefined` in local mode; the field stays in the generated JSON Schema, so an editor can fill it and the save fails. | One confusing field on 108 product forms. | Leave the field out of the local-mode product schema (the form then hides it); decide how a stray `price` in a file is reported (strip or refuse) and test it. | S, medium | 1 (+1 test) | Trigger: CMS connection (3.4a) |
| M3 | **The catalog import deletes CMS edits** (1.2b open). `scripts/import-biofitpro-catalog.ts` rewrites and removes `.md`, `.yaml`, `.webp` in the three managed folders (header comment, lines 7-11). | Once editors work in the CMS, one import run loses their edits (the dirty-tree check does not help: CMS edits are committed). | Before the CMS goes live: retire `import:catalog` (or make it refuse when a managed file differs from what it last wrote) and say in `README.md` that the content files are the source. | S, medium | 1 to 2 | Trigger: before the CMS goes live |
| M6 | **`CartCopy` is `Record<string, string>`** (2.5a open): `src/lib/checkout/browser-config.ts:10`. `cart-view.ts` reads `copy.<key>` with no check that the key exists in the cart settings. | A renamed key in the schema renders `undefined` in the drawer with no compile error. | Derive the type from `Settings<'cart'>` without `kind` and the two switches, and check every key in `parseCartSettings`. | S, low | 2 (+2 tests) | With C2 |
| M7 | **Script-built UI in the CMS preview.** The drawer and `/buscar/` build their DOM in scripts; AnangkeCMS does not rerun scripts after a swap and offers `reload` paths per site (`preview-render-server.md`, "Reload mode"). Its `sites/biofitpro.config.ts` has no `reload` list. | Editors of cart or search copy see the change only after "Reload preview". | CMS-side: add `reload: ['/buscar/']` in the CMS's site config, and tell editors to reload for drawer copy. No change in this repo. | – | 0 here | At 3.4a |
| M4 | **Every field described:** closed. `undescribedFields` (`src/lib/pages/shared.ts:46-64`) reports missing and blank descriptions; it runs for settings (`settings/schema.test.ts:486-493`), every page, every Inicio section branch (`home.test.ts:548-554`) and the catalog. It does not follow unions, but each branch is tested on its own. Closes the 14.3 and 18.1a optionals. | – | – | – | – | Closed |
| M5 | **No literal copy in templates or scripts:** closed. 0 literal text nodes and 0 literal `aria-label`, `alt`, `title`, `placeholder` in `.astro`; Spanish in `.ts` only in `.describe()` examples. Code-only visible text that stays: the order prefix `BF-` (`src/lib/checkout/order.ts:43`), `×` in the sent summary (`cart-view.ts:220`), `−` and `+` on the steppers (`cart-view.ts:105,107`). | – | Keep: symbols, and a prefix that is store identity (documented in `docs/features.md:20`). | – | – | Keep (trigger for `BF-`: another store) |
| M8 | The CMS's `buildTimeFields` entry still matches our file (`content.config.ts:4`). | – | – | – | – | Closed |

## 6. Scenario 4: a second language (readiness only)

**Cost today.** Copy is already in content and settings, and routes are in one module (`src/lib/routes.ts`), so a second language needs no copy hunt. What is spread is the locale itself.

**Template intent.** The template is English (`<html lang="en">`, template `Layout.astro:36`). We switched to Spanish (on purpose) by editing literals in place, so no locale source exists.

| Id | Finding and evidence | Cost today | Fix | Effort, risk | Files | When |
| --- | --- | --- | --- | --- | --- | --- |
| L1 | **Five locale literals, four spellings:** `lang="es"` (`Layout.astro:70`), `og:locale` `es_EC` (`Layout.astro:86`), `'es-EC'` (`cart-view.ts:147`, `orderTime`), `'es'` (`src/lib/commerce/brands.ts:17,20`, collation), `'en-US'` (`whatsapp.ts:16`, money; deliberate, see C2). `$` is also hard-coded in `card.ts:15` and `shipping.ts:16` (C2). | 4 files to find and keep in step. | `src/lib/locale.ts`: the language, the region and the money locale as named constants (`es`, `EC`, `en-US`), with `htmlLang`, `ogLocale` and the time locale derived from them; one line in the depcruise browser-safe list. Code constant, not a CMS field: editors should not change it. | S, low | 4 + 1 new (+2 tests) + depcruise | After 20.1a (depcruise); the `Layout.astro` lines after 20.1b |
| L2 | Spanish routes (`/tienda/`, `/producto/`) in `src/lib/routes.ts`. | – | Keep: the brief rules out translated routes; one module if that changes. | – | – | Keep |
| L3 | **Language rules in code:** plural forms are `one`/`many` pairs in copy (`resultCount`, product-card counts), enough for Spanish and English; the status message writes the date as day/month in code (`whatsapp.ts:151-152`); `formatPhoneDisplay` is Ecuador-specific (`whatsapp.ts:30-36`, a country rule, not a language one). | – | Keep: correct for Spanish in Ecuador. `Intl.PluralRules` and a date pattern from the locale only when a language needs them. | – | – | Trigger: a second language is real |

## 7. Scenario 5: tidiness and tech debt

| Id | Finding and evidence | Fix | Effort, risk | When |
| --- | --- | --- | --- | --- |
| D1 | **`src/lib/ui/search-panel.ts`, 821 lines:** pure helpers (`:28-340`) and DOM wiring (`:340-821`, `initSearchBox` alone `:464-701`). `search-results.ts:35` imports `sharedIndexLoader` from it, so the results page depends on the panel module. `isText`/`isRecord` are written twice (`search-panel.ts:58,62`, `search-results.ts:92,96`; also `isRecord` in `cart.ts:57`). Tests: 2,634 lines over two files. Only 4 commits this month: stable, well tested (mutation 94.4 in 11.1a). | Optional: move the index guard, parser and loaders (`:103-187`) and the two guards into `src/lib/ui/search-index.ts`; leave the rest. A deeper split earns little while the file is stable. | M, low | Optional, after 20.1a (it adds the `search` event here) |
| D2 | **Small dead code.** `cartCount`, `cartTotal` (`cart.ts:33-39`, test-only); `data-provider` on `<body>` (`Layout.astro:118`, read nowhere; also in the template); `scripts/split-catalog.mjs` (`package.json:11`, a template one-off for single-file catalogs). | Delete: the first two with C3, `data-provider` with M1, the script with the owner's OK (it is in `package.json`). | S, low | With C3, M1 |
| D3 | **Theme key written twice:** `'biofitpro-theme'` in the inline script (`Layout.astro:109`) and `THEME_KEY` (`src/lib/ui/theme.ts:8`), kept in step by a comment. | Render the inline script from the constant, as `REVEAL_PREHIDE_SCRIPT` does (`Layout.astro:113`). | S, low | With M1 |
| D4 | **Settings schema in one file** (`src/lib/settings/schema.ts`, 392 lines, 10 groups, 25 commits this month); page schemas are one file each (`src/lib/pages/schemas/`). | Keep. Split per group as pages are only past about 500 lines or when two tasks conflict on it (20.1a adds a group). | S, low | Trigger |
| D5 | **`docs/content-model.md`:** 52 KB, 62 commits since 2026-12-01, the most-edited file (watch list). | Keep watching. If 20.1a and 20.1b conflict on it, split it per area (catalog, pages, settings). | S, none | Trigger |
| D6 | **`docs/theming.md` disagrees with the code:** `:49` says components take type from the tokens (T2); `:30` lists the legacy names (T3). | Fix with T3's last stage: say which sizes are tokens and which are literal; drop the legacy paragraph. | S, none | With M1 |
| D7 | **`.astro` files are not checked:** `tsc --noEmit` skips them (no `@astrojs/check` in the gates: 4.2a and 18.3a open) and depcruise reads `.ts` only (1.0a open), so a `<script>` in a component can import a server module unchecked. Today every component script imports browser-safe modules only (checked by hand for `CartDrawer`, `ContactForm`, `Offers`, `NavDrawer`, `SearchBox`, `ProductListing`, `buscar`). | Add `@astrojs/check` to the gates. A new dev dependency: the owner's call, in an own-install worktree. | S, low | Owner |
| D8 | **Combos cap in code only:** `COMBOS_LIMIT = 3` (`src/lib/home/catalog.ts:68`); the section's description does not say so (`src/lib/pages/schemas/home.ts:228`) (4.3a open). | One `.describe()` line. | S, none | With M1 |
| D10 | **Browser-safe rule misses two folders.** `src/lib/home/` and `src/lib/contact/` ship to the browser (`Social.astro` imports `lib/home/tiktok.ts`, `Offers.astro` imports `lib/home/offers.ts`, `ContactForm.astro` imports `lib/contact/form.ts`), but the depcruise `browser-safe` rule covers only `cart.ts`, `checkout/`, `catalog/`, `text.ts`, `ui/` (`tooling/dependency-cruiser/dependency-cruiser.cjs:81`). Safe in fact today (they import `checkout/whatsapp`, `text`, and a type). | Add `home/` and `contact/` to the `from` path (one line), in the task that already edits the depcruise config. | S, low | With L1 (20.2c) |
| D9 | `@ts-expect-error -- untyped module` in 3 tests (`Layout.test.ts:12`, `card-catalog.test.ts:3`, `search-index-endpoint.test.ts:5`). | Keep: test-only, commented. | – | Keep |

### 7.1 Section 6b open items

Verified at `66472b5`. "Closed" means the code no longer has the problem. Items that are owner content or look calls (photos, copy, spacing, contrast taste) are listed in one row and kept: they are not structure.

| Task | Open item | Verdict |
| --- | --- | --- |
| 2.5a | Drawer branches on `data-checkout`; `CartCopy` untyped | Open: C4 (trigger), M6 (proposed) |
| 2.4a | `QuantityStepper` literal aria; `metaSuffix` " — BioFitPro"; dead `[data-qty-input]` branch | Closed: labels are props (`QuantityStepper.astro:28-40`), suffix is `" — {store}"`, branch gone |
| 4.3a | "BioFitPro" literal in templates and prose | Open: M1 |
| 4.3a | Combos cap 3 not in `.describe()` | Open: D8 |
| 4.3a | `getPageChecked` helper | Keep: no current need found |
| 4.5a | `Footer.astro` hardcodes the name | Closed (none in `Footer.astro`) |
| 4.5a | Default palette and `white`/`black` unguarded | Keep: 2 uses, both intended (`Social.astro:142` white card behind a white screenshot; `404.astro:26`, gone with T4) |
| 4.1a | `docs/theming.md` names `SITE.name` | Closed |
| 4.1a | `access.test.ts` misses `import.meta.glob`; Layout awaits could use `Promise.all` | Keep: no such import exists; build-time only |
| 1.0a | depcruise skips `.astro`; `scripts/**` exception untested | Keep: D7 |
| 4.6a | CMS form must leave out `price` | Open: M2 |
| 4.6a | `lowestVariantPrice` assumes one currency | Keep: one currency (USD) |
| 4.2a | Duplicate anchors; footer-anchor descriptions; `@astrojs/check` | Closed (`home.ts:31,41,51-81`); `@astrojs/check`: D7 |
| 2.9a | Drop-shadow literal; `_rgba(` guard; `producto` hero without packshots | Closed (`--drop-shadow-packshot`, guard regex, `superRefine` at `home.ts:77-81`) |
| 3.1a | 404 `noindex` | Open: T4 |
| 3.1a | `og:type` product; description fallback; `AggregateOffer` | Keep: SEO polish for 20.1b or later |
| 3.6a, 5.2a, 5.6a, 6.4a | `content-model.md` stale routes; missing `cartLabel`, `phoneText`, `map.directions` rows | Closed (the remaining `/products/` mentions are content folders, not routes) |
| 3.6b, 8.1a | `.env.example` stale comments | Not verified: agents cannot read `.env.*`. Owner |
| 8.1a | `Reviewer.md:31` says the user merges; Stryker `_comment` | Closed (18.3a; `Reviewer.md:3`) |
| 8.1a | Real client number in `docs/handoff/` | Keep: owner's files |
| 1.2b | Import deletes committed CMS edits | Open: M3 |
| 5.2a | Nav drawer "Carrito" clicks the header's `#cart-button` (`NavDrawer.astro:99`) | Keep: one id, both scripts own their drawer; revisit with C4 |
| 5.5c | Harden `isImageMetadata` | Closed (`src/lib/pages/index.ts:34-45`) |
| 7.1a | Exact-HTML `lineHtml` tests | Keep: T7 |
| 9.1a, 9.1b | `isSearchQuery('a b')`; unknown placeholders not validated | Keep: by design; low value |
| 10.1a | Unused `CategoryChip.astro` | Closed (18.3a) |
| 11.1a | Double-init guard; Enter goes to the shop query | Closed (`search-panel.ts:781`; `searchResultsUrl` uses `routes.search`, `:281-283`) |
| 11.2a | Event lost before init; `1 de 1 productos` | Closed (`LISTING_READY_ATTRIBUTE`, `listing.ts:48`; `resultCount.one`) |
| 14.3 | Description check for missing, not only blank | Closed: M4 |
| 15.1a, 15.1b | Future `createdAt`; slice before freshness | Closed (`ORDER_FUTURE_SKEW_MS`, `cart.ts:52,131-134`; the cap counts after freshness) |
| 15.1b | A row that expired while the drawer is open does nothing | Keep: silent no-op, rare |
| 18.1a | Walker skips unions; `openOrder` kinds browser-only | Keep: M4 (branches tested), C4 |
| 18.3a | Token renames (about 59 files); Dependabot | T3 (6 files); Dependabot keep (dev-only, no fix upstream) |
| Owner content and look calls | 1.2a, 2.1a, 2.2a, 2.3a, 2.6a, 2.7a, 3.2a, 3.3a, 5.1a-c, 5.3a, 5.4a-b, 5.5a-b, 5.7a, 5.8a-b, 5.9a, 6.1a-3a, 6.5a, 6.6a, 8.2a, 9.2a, 9.3a, 10.2b, 12.2a, 12.3a, 13.1a-5a, 16.2a, 17.1a, 17.2a, 18.2a, and the content list in section 6c | Keep: photos, copy, spacing and contrast taste, browser checks. Not structure; not re-verified here |

### 7.2 Section 6 watch list

| Item | Verdict |
| --- | --- |
| Reviewer working copies outside the repo | Keep: process rule (in `Reviewer.md`) |
| Validate the saved last order's `image` | Closed (`cart.ts:64-65`) |
| `content-model.md` rebase conflicts | Keep watching: D5 |
| Lighthouse with the TikTok embed | Closed in effect: the embed loads near the viewport (`TIKTOK_NEAR_MARGIN`, `src/lib/home/tiktok.ts:13`) behind a screenshot placeholder (13.4a, 13.5a). Re-measure with 20.1a's Lighthouse run |
| 108 cards on `/tienda/` | Keep watching: all cards are in the HTML, paging is client-side (`LISTING_PAGE_SIZE = 12`); no LCP problem measured |
| Long WhatsApp URLs | Keep: the test logs the length (`whatsapp.test.ts:260`) |
| Reviewer thread overflow; shared `node_modules` damage; owner's handoff file | Keep: process rules |

## 8. Proposed tasks

Five tasks, file lists that do not overlap. 20.2a and 20.2b can start now (no file of 20.1a or 20.1b). 20.2c and 20.2d start after 20.1a merges and can run beside each other. 20.2e is the follow-up that closes the staged items; it starts after 20.1b, 20.2b and 20.2c merge. Tests listed with a file are that file's own tests.

| Task | What | Effort | Start | Files |
| --- | --- | --- | --- | --- |
| **20.2a** Dead checkout path | C1: delete `commerce.checkoutUrl`, its type, the second Shopify `cartCreate` and their tests; fix the provider module's header comment. | S | Now | `src/lib/commerce/index.ts` (+test), `src/lib/commerce/types.ts`, `src/lib/commerce/shopify.ts` (+test) |
| **20.2b** Type tokens, legacy names, 404 | T1 (all but `CartDrawer.astro`), T3 first stage, T4. Accept: computed font size and line height unchanged at 390 and 1440 for every swapped heading and price (mind the `--tw-leading` pitfall); 404 has `noindex`; the owner looks at the 404. | S | Now | `src/components/ui/SectionHeading.astro` (+test), `src/components/ui/Price.astro`, `src/components/shop/CategoryHeader.astro` (+test), `src/components/home/Goals.astro`, `src/components/site/NavDrawer.astro` (+test), `src/components/site/ThemeToggle.astro`, `src/pages/404.astro` |
| **20.2c** Money, totals, locale source | C2, C3, M6, L1 (all but `Layout.astro`), D10, `cart-view.ts` part of T3, D2 (`cartCount`, `cartTotal`). Accept: every formatted price and WhatsApp message unchanged (existing message tests pass untouched); knip and depcruise clean. | S to M | After 20.1a | new `src/lib/locale.ts` (+test), new `src/lib/checkout/money.ts` (+test), new `src/lib/checkout/totals.ts` (+test), `src/lib/checkout/whatsapp.ts` (+test), `src/lib/checkout/shipping.ts` (+test), `src/lib/checkout/browser-config.ts` (+test), `src/lib/ui/cart-view.ts` (+test), `src/lib/ui/product-order.ts` (+test), `src/components/product/ProductInfo.astro`, `src/lib/catalog/card.ts` (+test), `src/lib/cart.ts` (+test), `src/lib/commerce/brands.ts` (+test), `tooling/dependency-cruiser/dependency-cruiser.cjs` |
| **20.2d** Search index module (optional) | D1, the small version: move the index guard, parser and loaders and the two type guards into `src/lib/ui/search-index.ts`; `search-results.ts` imports from it. Accept: no behaviour change; mutation on the changed files not below 11.1a's. | S to M | After 20.1a | `src/lib/ui/search-panel.ts`, `src/lib/ui/search-panel.test.ts`, `src/lib/ui/search-panel-box.test.ts`, `src/lib/ui/search-results.ts` (+test), new `src/lib/ui/search-index.ts` (+test) |
| **20.2e** Store name, shell follow-ups | M1, D8, the rest of L1 (`lang`, `og:locale`), D2 (`data-provider`), D3, T1 and T3 last stage (`CartDrawer.astro`, `Layout.astro`, delete the aliases), D6. Accept: built pages and WhatsApp messages show the same text; color guard passes; no alias left in `global.css`. | S to M | After 20.1b, 20.2b, 20.2c | `src/lib/settings/index.ts` (+test), `src/content/settings/whatsapp.yaml`, `src/content/pages/home.yaml`, `src/content/pages/contacts.yaml`, `src/components/contact/ContactCards.astro`, `src/components/home/Faq.astro`, `src/components/home/Combos.astro`, `src/lib/pages/schemas/home.ts` (+test), `src/layouts/Layout.astro` (+test), `src/components/site/CartDrawer.astro`, `src/styles/global.css`, `docs/content-model.md`, `docs/theming.md` |

Not proposed as tasks (triggers): C4 (second checkout), T2 (theme that changes type), M2 and M3 (CMS connection), D4 and D5 (conflicts), T7 (next cart-row restyle). For the owner: D7 (`@astrojs/check`, a new dev dependency), `scripts/split-catalog.mjs` removal (D2), the 404 look (T4), and M7 (a line in the CMS's own site config).
