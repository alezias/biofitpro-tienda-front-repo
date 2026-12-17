# Workplan, phase 1: the storefront

Written 2026-12-16 by the Architect. It turns `internal/Designs/PHASE-1-DESIGN.md` (contracts) and `SYSTEM-DESIGN.md` (decisions D2 to D10) into tasks and waves. The brief's section 8 sets stages (stage 0 Foundation, 1 data and shell, 2 pages, 3 polish and ship); waves group tasks freely inside this plan. For now waves 1 to 3 cover stages 1 to 3 one to one; the Lead may split or regroup them. **Status:** gap review round 1 done 2026-12-17 (Lead and Architect); D2 to D12 decided by the user on 2026-12-17.

**Changes from the review (2026-12-17):** 1.4a loses `ProductCard` (new 1.4b); `Layout.astro` leaves 1.3a (its `data-*` change moves to the new 1.5b); 1.5a splits into 1.5a (components) and 1.5b (Layout data, removals, link test); `routes.ts` and no dependency go to 1.6a; the Inicio schema becomes 2.8a and the `producto` hero 2.9a; wave 2 dependencies are per task (section 4.1). Source paths are in section 4.3.

**User decisions (2026-12-17):** one WhatsApp number in the repo, the test number (D11 replaces D3; 1.3a shrinks, 1.5b and 3.5a lose their real-number steps); dark mode as a demo (D12 replaces D9; 1.5b keeps the theme toggle); D2, D4 (as a convention), D5, D7, D8 decided; new merge policy (section 2).

## 1. Goal and done-when

Deliver the brief: a deployable, CMS-editable store with 108 products, 6 pages and the cart matching the design, and a working WhatsApp order. Live Dec 18, hard limit Dec 23.

Done when the brief's section 11 holds:

- [ ] `npm run check` green, CI green, `npm run build` works.
- [ ] 108 products, 13 categories; SKU check passes; every product page renders; images optimized.
- [ ] All 6 pages and the cart match the PNG exports at 390 and 1440 (side-by-side review).
- [ ] A multi-item cart opens WhatsApp with the right lines, shipping note and total (the test number, the only one in the repo: D11).
- [ ] No header or footer link leads to a missing page; disclaimer present; account, privacy, terms, favorites gone.
- [ ] "Monverd" everywhere; no "Mönverd" in `src/`.
- [ ] CMS edit, preview, publish works once on the real repo.
- [ ] Live URL; Lighthouse and mobile checks noted in the PR.
- [ ] `README.md` explains run, env vars, content layout, SKU rules, adding a product, running the CMS.

## 2. Working rules

The rules of `internal/README.md` section 2 apply. Phase rules:

- **One number (D11).** The only WhatsApp number in the repo is the test number `593986424406`, in `whatsapp.json` `phone`. Every `wa.me` link goes through `whatsappTextUrl(phone, text)`; fixtures use the same number. The Reviewer checks that no other number and no hand-built `wa.me` link appears.
- **Merge policy (user, 2026-12-17).** The Lead merges a PR after the Reviewer clears it and the required checks are green. The user merges 1.3a, 1.5a, 1.5b and every PR that touches the cart or the checkout (`src/lib/cart.ts`, `src/lib/checkout/**`, `CartDrawer.astro`, `cart-view.ts`; 2.5a at least).
- **Dark mode (D12).** Each UI task checks its work in dark too: readable (AA contrast) and consistent, not pixel-matched. One dark screenshot per page is enough.
- **Every new `.ts` under `src/` gets a `*.test.ts` next to it** (coverage floors, no exclusions without the user). Logic goes in `.ts` modules; `.astro` files stay thin.
- **One page per task** in wave 2; a page task touches only the files section 4.2 gives it.
- **Visual check.** Each UI task ends with screenshots at 390 and 1440 of what it built, next to the matching PNG in `docs/handoff/export/png/`, attached to the PR (the Lead takes them with the preview tools if the builder cannot).
- **Copy.** All visible text in Spanish, from `page-spec.md` and the HTML exports; never invented claims (brief section 3).
- Tags: `[build]` runs `astro build` or e2e (one at a time when memory is tight), `[user]` needs Alejandro, `[shared]` touches a serialized file.
- **Drop order if late (brief):** motion polish (3.2a), Nosotros polish (2.7a beyond structure), TikTok embed (part of 2.2a), the `producto` hero variant (2.9a). Never drop: catalog, WhatsApp order, Spanish copy, SKUs.

## 3. Decisions

| # | Decision | State | Gates |
|---|---|---|---|
| D2 | Catalog fields are optional additions (incl. `freeShipping`, `variantKind`) | decided (user, 2026-12-17) | 1.1a |
| D3 | Two WhatsApp numbers | superseded by D11 | — |
| D4 | Settings reach the browser only as `data-*` (a convention) | decided (user, 2026-12-17) | 1.3a, 1.5b |
| D5 | `store.json`; WhatsApp number only in `whatsapp.json` | decided (user, 2026-12-16; deviates from brief) | 1.3a |
| D6 | CMS-edited images in page copy, not settings | decided (user, 2026-12-16; deviates from brief) | 2.1a, 2.2a |
| D7 | Spanish routes via `src/lib/routes.ts` | decided (user, 2026-12-17) | 1.6a, 1.5a |
| D8 | Static listing pages, chips are links, client sort and load-more (fallback: JSON for cards past 12 if Lighthouse flags `/tienda/`) | decided (user, 2026-12-17) | 2.3a |
| D9 | Light theme only | superseded by D12 | — |
| D10 | User's answers to the brief's open items | decided (user) | 2.1a, 2.2a, 2.7a |
| D11 | One WhatsApp number in the repo: the test number, in `whatsapp.json` `phone` | decided (user, 2026-12-17) | 1.3a |
| D12 | Dark mode as a demo: light default, `localStorage`, no flash, subtle toggle | decided (user, 2026-12-17) | 1.4a, 1.5a, 1.5b |

All decisions are settled: D5 and D6 on 2026-12-16, the rest on 2026-12-17.

## 4. Waves

### 4.1 Table

| Wave | Tasks | Goal | Closes when |
|---|---|---|---|
| 1 Data and shell (brief stage 1, Dec 17) | 1.0a, 1.1a, 1.2a, 1.3a, 1.4a, 1.4b, 1.5a, 1.5b, 1.6a | Real catalog, settings, number rule, tokens and components, split layout, page skeleton on Spanish routes | All merged; site builds with 108 products in the new shell |
| 2 Pages (brief stage 2, Dec 17 evening to Dec 18) | 2.1a, 2.2a, 2.3a, 2.4a, 2.5a, 2.6a, 2.7a, 2.8a, 2.9a | The 6 pages and the cart per design | All merged; order flow works end to end |
| 3 Polish and ship (brief stage 3, Dec 18) | 3.1a, 3.2a, 3.3a, 3.4a, 3.5a, 3.6a | SEO, motion, QA, CMS, deploy, README | Done-when list of section 1 holds |

Order and parallel lanes (at most 3 builders at once):

```text
now:     1.1a   1.3a   1.4a   1.6a   (+ 1.0a, Foundation; not together with 1.2a: package.json)
then:    1.2a  after 1.1a
         1.4b  after 1.1a, 1.4a
         1.5a  after 1.3a, 1.4a, 1.6a
         1.5b  after 1.5a
wave 2:  2.5a  after 1.5b                 (CartDrawer + cart-view)
         2.8a  after 1.6a                 (home schema + YAML only)
         2.1a  after 2.8a, 1.2a, 1.4b
         2.3a  after 1.6a, 1.2a, 1.4b
         2.4a  after 1.6a, 1.2a, 1.4b (and 2.3a for the shared script helpers, if any)
         2.6a, 2.7a  after 1.6a, 1.2a    (no card needed)
         2.2a  after 2.1a · 2.9a (producto hero, droppable) after 2.1a
wave 3   3.1a [shared] · 3.2a · 3.3a (QA, after all of wave 2) · 3.4a [user] · 3.5a [user] · 3.6a
```

Page tasks do not need 1.5a/1.5b: they render inside the Layout on `main` and pass props. At most 3 builders at once; that cap binds more than the dependencies.

### 4.2 Shared files (serialize these)

- `package.json`, lockfile, `astro.config.mjs`, `tooling/**`, `.github/workflows/**`: only 1.0a, 1.2a (one npm script) and 3.1a; never two at once.
- `src/lib/commerce/{schema,types,content,shopify}.ts`: 1.1a only.
- `src/layouts/Layout.astro`: 1.5a, then 1.5b, then 3.1a (head tags). Page tasks never edit it; they pass props (`title`, `description`, `ogImage`).
- `src/lib/pages/schema.ts` (the union): 1.6a only. Page tasks edit `src/lib/pages/schemas/<page>.ts`.
- `src/styles/global.css`: 1.4a, then 3.2a.
- `docs/content-model.md`: each schema task edits its own section; rebase on `main` before pushing.
- `src/lib/checkout/whatsapp.ts`: 1.3a, then 2.5a.

### 4.3 Source paths for briefs (absolute; outside the repo, read-only)

`<H>` = `C:\Users\aleja\DesignWork\StoreFronts\BioFitPro_project\handoff`. Never modify anything under `<H>`; copy into the repo.

- Catalog photos: `<H>\catalog\images\<handle>.webp` (108 files; never copy `raw\`).
- Site images: `<H>\assets\hero-lifestyle.jpg`, `goal-ganar-masa.jpg`, `goal-energia.jpg`, `goal-bienestar.jpg`, `credits.md`.
- Instagram: `<H>\assets\instaCaptures\Screenshot 2026-12-16 2013*.png` and the rest: exactly 6 files, use all (the user trimmed them). The Lead lists which are videos and the tile order in the 2.2a brief.
- Logo: `<H>\design\inputs\logo_transparent.png` (large transparent margin: crop to the visible area).
- Map: the repo copy `docs/handoff/export/Map Embeding.txt`.
- Content images: `image()` accepts `../../assets/products/<handle>.webp` from `src/content/products/<handle>.md`.

## 5. Tasks

Complexity hint for the Lead's model choice: S (low), M (standard), L (high; Sonnet needs the user's approval).

### Wave 1: data and shell

#### 1.0a Layer rules in dependency-cruiser — after none · `[shared]` · S · Foundation

- **Why:** SYSTEM-DESIGN section 6; Foundation's stage 2 left this open.
- **Do:** add the rules of section 6 points 1 to 3 to `tooling/dependency-cruiser/dependency-cruiser.cjs`: `lib-not-to-ui` (lib → components/layouts/pages), `browser-safe` (the listed browser modules → `astro:*`, `src/data`, `src/lib/settings`, server-only commerce files), `settings-access` (only the allowed importers of `src/data/settings`). Inline `<script>` blocks in `.astro` files are outside depcruise's reach (D4 is checked in review there). If a rule fails on `main`, add it as `warn` and name the task that fixes it.
- **Done when:** `npm run depcruise` green; a deliberate bad import in a scratch branch fails it (note in the Result).

#### 1.1a Catalog schema extension — after none · M

- **Why:** G1; PHASE-1-DESIGN 2.1; D2.
- **Do:** add the product and category fields of 2.1 to `catalogSchemas` (with `.describe()`), to `Product` and `Collection` in `types.ts`, and map them in `content.ts` (`toProduct`, `toCollection`). Add `src/lib/commerce/icons.ts` (`ICON_NAMES`, with test). `shopify.ts` leaves the new fields unset. Update `docs/content-model.md` products and categories tables with the Spanish labels of 2.1. Add D2 to `docs/decisions.md`.
- **Done when:** schema, content and shopify tests cover the new fields (defaults, an invalid `variantKind`, Shopify mapping without them); `npm run test:shopify` passes; the demo products still build.

#### 1.2a Catalog import — after 1.1a · `[build]` · M

- **Why:** brief section 5; PHASE-1-DESIGN 2.2; G2.
- **Do:** write `scripts/import-biofitpro-catalog.ts` and its test per 2.2 (pure mapping exported and tested; I/O in `main()`); add the npm script `import:catalog`. Set `sku.json` prefix `BFP`. Run it: 108 products, 13 categories, 108 photos into `src/assets/products/`, demo products and categories and their assets removed. Featured: the 8 products listed in 2.2.
- **Done when:** a test scans `src/` and fails on "Mönverd" (it replaces the guard dropped from 1.3a); the import test covers flavors, options, default variant, combos with `includes`, `extraCopy` into the body, null fields omitted, "Mönverd" normalized, a missing variant SKU failing, a featured title matching 0 or 2 products failing; a second run gives no diff; `npm run build` passes the SKU check; `npm run sku:next -- PRO` prints `BFP-PRO-<next>` and `npm run sku:next` with no arguments lists the 13 codes; spot-check 3 product pages in dev (a flavor product, an option product, a combo).

#### 1.3a Settings and WhatsApp modules — after none · M

- **Why:** G7; PHASE-1-DESIGN 2.3 and 2.4; D4, D5, D11.
- **Do:** `src/data/settings/store.json` and Spanish `whatsapp.json` per 2.3, `phone: "593986424406"`. `src/lib/settings/` (`schema.ts` with Zod schemas for both files, `phone` digits only 8 to 15; `index.ts`: parsed `settings`, `whatsapp`, `whatsappForBrowser()`). `src/lib/checkout/shipping.ts`; in `whatsapp.ts`: `whatsappTextUrl`, `formatPhoneDisplay`, the optional shipping line. `commerce/index.ts` uses the parsed settings. **Do not touch `Layout.astro`** (its `data-*` switch and the cart key are 1.5b). Add D4, D5, D11 to `docs/decisions.md`; add the settings section of `docs/content-model.md` (Spanish label of `phone` per 2.3).
- **Done when:** tests: the schemas accept `593986424406` and refuse `+593…`, spaces, 7 and 16 digits; `formatPhoneDisplay` for an Ecuador mobile and another country; `whatsappTextUrl` encodes accents, `&`, `#`, `+`, emoji and new lines; shipping at 29.99, 30, 30.01.

#### 1.4a Tokens, fonts and base components — after none · M

- **Why:** brief section 6 first three bullets; PHASE-1-DESIGN 3; D12.
- **Do:** replace the `@import`/`@theme`/`.dark` part of `src/styles/global.css` with `biofitpro-theme.css`; copy the 4 Fraunces files to `public/fonts/` (preload the italic headline weight); Manrope from Google Fonts with `preconnect` and `display=swap` (self-host only if under 30 minutes). Build `src/components/icons/` (Icon.astro and the set: category icons of Inicio, cart, menu, close, plus, minus, check, arrow, WhatsApp, Instagram, TikTok, truck, map pin, clock, phone) and `src/components/ui/` (Button variants, Badge, Price, SectionHeading with the `*word*` emphasis via `src/lib/text.ts`, Input, BenefitList, CategoryChip, QuantityStepper). `ProductCard.astro` is **not** in this task (1.4b). A temporary `src/pages/_components.astro` gallery is fine during the task; delete it before pushing.
- **Done when:** `.ts` helpers tested (emphasis parser); the 3 Biome warnings of the old `global.css` are gone; a screenshot of each component state against `design-system.md`, in light and in dark (dark: readable and consistent with the `.dark` tokens, AA contrast on text and focus rings).

#### 1.4b ProductCard — after 1.1a, 1.4a · S/M

- **Why:** the card is used by Inicio, Tienda and Producto; one owner avoids three copies.
- **Do:** rework `ProductCard.astro` to the design (photo or jar placeholder, badges from `isCombo`/`promo`/`freeShipping`, brand, title, meta "size · N sabores"/"N opciones", price, add button) and the card meta helper (`.ts`, with test).
- **Done when:** helper tested; screenshots of a flavor product, an option product and a combo against the card in `tienda-desktop.png`.

#### 1.5a Shell components and Layout composition — after 1.3a, 1.4a, 1.6a · `[shared]` · M

- **Why:** G4, G9; brief section 6 (header, announcement); D7, D12.
- **Do:** `src/components/site/`: AnnouncementBar, Header (nav Inicio/Tienda/Combos/Nosotros/Contacto via `routes`, WhatsApp button, cart count), NavDrawer, Footer per design (category links, Ayuda anchors to `/#preguntas`, contact block from settings, legal line, disclaimer). `src/lib/ui/drawer.ts` (open, close, focus trap, Esc; with test). Logo from `<H>\design\inputs\logo_transparent.png` (cropped) into `src/assets/site/logo.png`, rendered with `<Image>` at 52/42 px high. Header sticky with border after 8 px. The template's theme toggle moves into a `ThemeToggle.astro` used by Header and NavDrawer: a very subtle icon button with an accessible name; light by default, no `prefers-color-scheme`, choice in `localStorage`, the inline no-flash script in the head; its logic in `src/lib/ui/theme.ts` (with test). Rewrite `Layout.astro` to compose these; `title`, `description` stay compatible and `ogImage` is added. The cart drawer markup and script move unchanged into `CartDrawer.astro`; the split is mechanical.
- **Done when:** keyboard: Tab through header, open and close both drawers with Enter and Esc, focus returns to the trigger; screenshots at 390 and 1440 match header and footer of `inicio-*.png`.

#### 1.5b Layout data, removals and link check — after 1.5a · `[shared]` · M

- **Why:** G3, G6, G8; D4, D11, D12.
- **Do:** render `whatsappForBrowser()` and the cart copy into `data-*` on `<body>` and parse them in the script; remove the JSON imports; cart key `biofitpro-cart`. Remove search, account and favorites buttons, the thanks modal, `favorites.ts` and their JSON. **Keep the theme toggle** (D12).
- **Done when:** a test over the link lists of `header.json`/`footer.json` against `routes`; the cart's checkout link uses `593986424406` via `whatsappTextUrl`; no link in `dist/` points to a removed route (script or grep noted in the Result); the theme survives a reload with no flash of the other theme.

#### 1.6a Page skeleton on Spanish routes — after none · S

- **Why:** G5, G6; PHASE-1-DESIGN 2.5 and 2.6; D7.
- **Do:** add `src/lib/routes.ts` (2.6, with test). Split `src/lib/pages/schema.ts` into `shared.ts` + `schemas/<page>.ts` (with tests); remove the `account`, `favorites`, `privacy`, `terms`, `faq` pages, YAML and schemas; move routes to `tienda/index.astro`, `tienda/[categoria].astro` (all categories + `combos`), `producto/[handle].astro`, `nosotros.astro`, `contacto.astro`, keeping today's content. Update `docs/content-model.md` (remove the deleted pages).
- **Done when:** `npm run build` lists exactly the routes of 2.6 plus 404. (The link check over `dist/` is 1.5b's.)

### Wave 2: pages

Each page task: its schema module, YAML (Spanish copy from the HTML export), page file, section components under `src/components/<page>/`, its section of `docs/content-model.md`, screenshots at 390 and 1440.

#### 2.8a Inicio schema and YAML — after 1.6a · S

- **Why:** one owner for the whole `home` schema so 2.1a, 2.2a and 2.9a only add components.
- **Do:** `src/lib/pages/schemas/home.ts` and `src/content/pages/home.yaml` with all 9 sections' fields per PHASE-1-DESIGN 2.5 and Spanish copy from `inicio-desktop.html`; the `home` section of `docs/content-model.md`.
- **Done when:** schema test; `npm run build` passes.

#### 2.9a Inicio hero variant `producto` — after 2.1a · S/M (droppable)

- **Do:** the `producto` hero (packshots + featured product card), selected by `heroVariant`.
- **Done when:** screenshots match `inicio-desktop.png` and `inicio-mobile.png` hero.

#### 2.1a Inicio, part 1: hero, categories, destacados, cómo pedir — after 2.8a, 1.2a, 1.4b · M

- **Why:** page-spec section 1 rows 1 to 4; D6, D10.
- **Do:** the `lifestyle` hero (default: `hero-lifestyle.jpg` into `src/assets/site/`, eager, `fetchpriority=high`, mobile bottom scrim, product card hidden on mobile). Section components in `src/components/home/`, one line each added to `index.astro`. Category tiles (8 from `categories.handles`, counts computed, accent colors, icon). Destacados (products with `featured`, 8). Cómo pedir (4 steps; button to `routes.shop()`).
- **Done when:** screenshots match the first four sections of `inicio-hero-alternativo-*.png` (lifestyle hero) and the rest of `inicio-*.png`; no "Gomitas de L-Arginina" in hero or sections.

#### 2.2a Inicio, part 2: objetivos, combos, FAQ, ofertas, redes — after 2.1a · M (the 6 Instagram tiles: use all 6 files, order and video flags in the brief)

- **Why:** page-spec section 1 rows 5 to 9, TikTok embed; D6, D10.
- **Do:** goals (3, `goal-*.jpg` into `src/assets/site/`), combos (first 3 `isCombo` by order; "Pedir combo" → `whatsappTextUrl` with a one-line order), FAQ (`<details>`, first open, `id="preguntas"`, button → WhatsApp), ofertas (number field → `offersTemplate` via WhatsApp, no backend), redes: Instagram 6 tiles from the 6 screenshots in `<H>\assets\instaCaptures\` copied to `src/assets/instagram/`, rendered square with `<Image>` `fit="cover"`, play icon on video ones, links to the profile; TikTok official creator embed with `embed.js` loaded only in this section, "Ver perfil en TikTok" fallback.
- **Done when:** screenshots match the remaining sections; with JS blocked the TikTok card still shows the fallback link; every link on Inicio resolves.

#### 2.3a Tienda, Categoría and Combos — after 1.6a, 1.2a, 1.4b · M

- **Why:** page-spec section 2; D8.
- **Do:** `collection` schema; `src/lib/catalog/listing.ts` (2.7, with tests); breadcrumb, category header with free-shipping badge, chips as links (Todos, Combos, 13 categories; active chip shows count; horizontal scroll on mobile), sort select (`?orden=`), grid 4/2 columns, 12 visible then "Cargar más". Title "Tienda" on `/tienda/`.
- **Done when:** sort and load-more tested in `listing.ts` and a happy-dom test of the script module; with JS off every product is visible (cards past 12 are hidden by a class the script adds, never in the HTML); screenshots match `tienda-*.png`.

#### 2.4a Producto — after 1.6a, 1.2a, 1.4b · M

- **Why:** page-spec section 3.
- **Do:** `product` schema; gallery (main image capped per 2.2, badge), info (brand, title, price + promo pill, size · servings, variant chips with the `variantKind` legend, combos show `includes` instead, benefits list, quantity stepper, "Agregar al carrito", "Pedir por WhatsApp" with product, variant, qty), assurance row, related (4, same category, excluding itself), Markdown description. Product JSON-LD is 3.1a's.
- **Done when:** a happy-dom test of the variant/quantity script (chip switch updates SKU and price; WhatsApp link updates); screenshots match `producto-*.png`; a flavor product, an option product and a combo render correctly.

#### 2.5a Cart drawer and order message — after 1.5b · M

- **Why:** page-spec section 4; brief section 7.
- **Do:** `CartDrawer.astro` and `src/lib/ui/cart-view.ts` per design: 480 px right drawer, bottom sheet on mobile, free-shipping bar (`shipping.ts`), lines with thumbnail, variant text, stepper, line total, subtotal, shipping ("Gratis" or "Se confirma por WhatsApp"), total, "Enviar pedido por WhatsApp", "Seguir comprando", payment note (6 % card/PayPal). Message tests of PHASE-1-DESIGN 2.4. Cart badge pop on add.
- **Done when:** message tests pass; a happy-dom test of `cart-view.ts` (add, change qty, remove, threshold crossing); manual: a 3-item cart opens `wa.me/593986424406` with the right message; screenshots match `carrito-*.png`.

#### 2.6a Contacto — after 1.6a, 1.2a · S

- **Why:** page-spec section 5.
- **Do:** `contacts` schema; 6 cards from settings (WhatsApp highlighted, phone text from `formatPhoneDisplay`, links via `whatsappTextUrl` and `tel:`, address, hours, TikTok, Instagram); form (nombre, WhatsApp, mensaje → `contactTemplate` → `whatsappTextUrl`, required-field messages); map iframe from `mapEmbedUrl`, `loading="lazy"`, 280 px, title attribute, placeholder behind it.
- **Done when:** a test of the form-to-message function (accents, empty fields refused); screenshots match `contacto-*.png`.

#### 2.7a Nosotros — after 1.6a, 1.2a · S

- **Why:** page-spec section 6; D10 (generic copy, no photo).
- **Do:** `about` schema; story (photo slot hidden when the image is empty), 4 values, brand chips from distinct `product.brand`. Copy is generic and makes no claims (no dates, team, certifications).
- **Done when:** screenshots match `nosotros-*.png` minus the photo; the brand list has no duplicates and no "Mönverd".

### Wave 3: polish and ship

#### 3.1a SEO — after wave 2 · `[shared]` `[build]` · M

- **Do:** `site` in `astro.config.mjs` from env `SITE_URL` (placeholder fallback `https://biofitpro-store.pages.dev` until the user sets the subdomain on Dec 17); `@astrojs/sitemap` (new dependency: Lead's call, `--own-install`) or a hand-written `sitemap.xml.ts` endpoint (preferred if under an hour: no dependency); `public/robots.txt`; per-page title and description from page copy; Open Graph tags and a default OG image; product JSON-LD (name, brand, sku, offers with USD price and `InStock`/`OutOfStock` from variants).
- **Done when:** a test of the JSON-LD builder; the sitemap lists every route; Rich Results test of one product page noted.

#### 3.2a Motion — after wave 2 · S (droppable)

- **Do:** the page-spec motion list in CSS (`global.css`) plus `src/lib/ui/reveal.ts` (IntersectionObserver, once); everything off under `prefers-reduced-motion`.
- **Done when:** reduced-motion check noted; no CLS added (Lighthouse).

#### 3.3a QA pass — after wave 2 · Lead + Reviewer (not coding)

- **Do:** side-by-side review of every page and the cart at 390 and 1440 against the PNGs; Lighthouse mobile on Inicio and Producto (≥ 85, CLS < 0.05); keyboard and focus pass; a dark-mode pass of every page (readable, consistent); link check of `dist/`; a full order on the test number. Each finding becomes a task `3.<n>a` in this plan.
- **Done when:** the findings list is closed or moved to SYSTEM-DESIGN backlog with the user's OK.

#### 3.4a CMS hookup — after wave 2 · `[user]` · M

- **Do:** brief section 9. The CMS-side files (`preview-render-server/sites/biofitpro.config.ts`, `cms.config.ts`) live in the AnangkeCMS repo: ask Alejandro before writing there. `uiHints` from `docs/content-model.md`. Check list of the brief.
- **Done when:** one edit (a price and a benefit) previewed and published as one commit.

#### 3.5a Deploy — after 3.1a · `[user]`

- **Do:** brief section 10. Alejandro creates the Cloudflare Pages project and the CNAME. Env: `COMMERCE_PROVIDER=content`, `CHECKOUT_PROVIDER=whatsapp`, `SITE_URL`, Node version. The live demo links to the test number (D11); the client's number comes later as a CMS edit of `phone`.
- **Done when:** the live site builds from `main`, every page loads on the subdomain, and the built HTML links to `wa.me/593986424406` (read the HTML, do not click).

#### 3.6a README — after wave 2 · S

- **Do:** brief section 11 last item: run, env vars, content layout, how to change the WhatsApp number (CMS, `phone`), SKU rules (`sku:next`), adding a product, re-running the import, running the CMS.

## 6. Watch list

- `content-model.md` rebase conflicts between page tasks: if they repeat, split it per page.
- Lighthouse on Inicio with the TikTok embed: if it costs more than 5 points, load `embed.js` on interaction or when the section scrolls into view.
- Cards for 108 products on `/tienda/`: if HTML weight hurts LCP, render only the first 12 and fetch the rest from a static JSON (a new task).
- Long WhatsApp URLs (30+ lines): watch the logged length in the message tests.

## 6b. Task results

Recorded by the Lead on 2026-12-17, after the merges. All CI checks (fast gates, e2e and browser, mutation on changed files) were green on the merged head. Mutation scores per file were not recorded; the job passed. No Stryker run was made locally.

| Task | PR | Merge | Result and open items |
| --- | --- | --- | --- |
| 1.1a Catalog schema | #12 | `0817547` | Done. Reviewer: no Required. |
| 1.6a Page skeleton, Spanish routes | #13 | `ceff718` | Done. knip fix (`ImageField` un-exported). |
| 1.4a Tokens, fonts, base components | #14 | `d496b30` | Done. Icon ids renamed to `ICON_NAMES`. Knip ignore `src/components/ui/**` stays until all components are consumed. |
| 1.2a Catalog import | #16 | `cd15b74` | Done. 108 products, 13 categories, 132 SKUs, 8 featured, idempotent. Open: optional follow-ups in 1.7a. |
| 2.8a Home schema and copy | #17 | `6381232` | Done. |
| 2.7a Nosotros | #18 | `20111c1` | Done. Neutral copy. Open: "Pfizer" chip question for the user. |
| 1.4b ProductCard | #19 | `69db042` | Done. Reviewer: no Required. |
| 1.3a Settings and WhatsApp | #15 | `d5846d8` | Done (user merge). Shipping compares whole cents; one number only. |
| 1.2b Import safety | #21 | `fc84f23` | Done. Dirty-tree refusal, deletion allowlist, variant SKU format. Open: committed CMS edits are still deleted on the next import. |
| 2.1a Inicio part 1 | #20 | `9eb3839` | Done after 1 review round (Hero used a hand-built wa.me link; tiles at 390 px). Open: replace the AI-generated hero photo before a commercial launch. |
| 2.6a Contacto | #22 | `9051cd7` | Done after 1 review round (hours helper contradiction). Hours "Lunes a viernes, 9:00 a 17:00" confirmed by the user. Open: no browser test of the form script (3.3a). |
| 1.5a Shell components | #23 | `70d7b6a` | Done (user merge). Open: moved to 1.5b: greeting text on shell buttons, prefix nav highlight, `role="dialog"`. |

In progress at this entry: 1.5b, 2.3a, 2.2a. Not started: 2.4a, 2.5a, 2.9a, 1.0a, 1.7a, wave 3.

## 7. Close checklist

- [ ] Every task has a Result.
- [ ] The done-when list of section 1 holds.
- [ ] Carried items are moved to SYSTEM-DESIGN's backlog.
