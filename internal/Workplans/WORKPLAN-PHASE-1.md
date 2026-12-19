# Workplan, phase 1: the storefront

Written 2026-12-16 by the Architect. It turns `internal/Designs/PHASE-1-DESIGN.md` (contracts) and `SYSTEM-DESIGN.md` (decisions D2 to D16) into tasks and waves. The brief's section 8 sets stages (stage 0 Foundation, 1 data and shell, 2 pages, 3 polish and ship); waves group tasks freely inside this plan. For now waves 1 to 3 cover stages 1 to 3 one to one; the Lead may split or regroup them. **Status (2026-12-18):** waves 1 to 7 merged (results table in 6b); open: 3.4a (CMS hookup with the user) and 3.5a (deploy). Decisions D2 to D16 are in `SYSTEM-DESIGN.md`.

**Changes from the review (2026-12-17):** 1.4a loses `ProductCard` (new 1.4b); `Layout.astro` leaves 1.3a (its `data-*` change moves to the new 1.5b); 1.5a splits into 1.5a (components) and 1.5b (Layout data, removals, link test); `routes.ts` and no dependency go to 1.6a; the Inicio schema becomes 2.8a and the `producto` hero 2.9a; wave 2 dependencies are per task (section 4.1). Source paths are in section 4.3.

**User decisions (2026-12-17):** one WhatsApp number in the repo, the test number (D11 replaces D3; 1.3a shrinks, 1.5b and 3.5a lose their real-number steps); dark mode as a demo (D12 replaces D9; 1.5b keeps the theme toggle); D2, D4 (as a convention), D5, D7, D8 decided; new merge policy (section 2).

**Course correction (user, 2026-12-17 evening; D13 to D16).** This is a demo whose content will change. Priorities, in order: (1) structure: efficient, modular, extensible, easy to connect to AnangkeCMS or another commerce backend, reusable for another project; (2) look and behavior: it shows what the site can do, with design values that may change; (3) content: believable, not exact. The Architect reviewed the work so far against them and AnangkeCMS (`C:\Users\aleja\DesignWork\CMSProject\AnangkeCMS`). Nothing merged is redone; wave 4 (section 5) amends it and runs before the rest of wave 2. Rules in section 2 change: review severity, "reads as the design", swappable content, CMS-ready reads. Rewritten: 1.0a, 1.7a (split), 2.4a, 2.5a, 2.9a, 3.2a (no longer droppable), 3.3a, 3.4a, 3.6a.

## 1. Goal and done-when

Deliver the brief: a deployable, CMS-editable store with 108 products, 6 pages and the cart matching the design, and a working WhatsApp order. Live Dec 18, hard limit Dec 23.

Done when the brief's section 11 holds:

- [ ] `npm run check` green, CI green, `npm run build` works.
- [ ] 108 products, 13 categories; SKU check passes; every product page renders; images optimized.
- [ ] All 6 pages and the cart read as the design at 390 and 1440, light and dark (D13: layout, hierarchy, tokens and behavior; not pixel values).
- [ ] Every text, number and image a visitor sees comes from a content or settings file; every one of them shows in the CMS live preview when edited (D14, 4.4a).
- [ ] A multi-item cart opens WhatsApp with the right lines, shipping note and total (the test number, the only one in the repo: D11).
- [ ] No header or footer link leads to a missing page; disclaimer present; account, privacy, terms, favorites gone.
- [ ] "Monverd" everywhere; no "Mönverd" in `src/`.
- [ ] CMS edit, preview, publish works once on the real repo.
- [ ] Live URL; Lighthouse and mobile checks noted in the PR.
- [ ] `README.md` explains run, env vars, content layout, SKU rules, adding a product, running the CMS.

## 2. Working rules

The rules of `internal/README.md` section 2 apply. Phase rules:

- **Priorities (D13).** Structure first, then look and behavior, then content. When time or effort must be cut, cut content precision first.
- **Review severity (D13).** A Required finding is about structure, correctness, accessibility, security, performance or a hard rule (one number, no health or legal claims, Spanish, no hand-built `wa.me` link). Content precision is Optional at most: copy wording, alt-text wording, catalog values, exact spacing, sizes or colors against the PNG. A content question never blocks a merge; it goes to the content list of section 6c for the user.
- **Swappable content (D14, D16).** Every visible or accessible string, number and image comes from a content or settings file, never from a literal in a component, page or script (aria labels included). A business value (shipping threshold, card surcharge, hours, number) lives once, in settings; copy names it with a placeholder (`{threshold}`, `{surcharge}`). Schemas give lists a range (`.min().max()`), not an exact count, and components lay out any count in the range.
- **CMS-ready reads (D14).** Content and settings are read during render through `getEntry`/`getCollection` or the `src/lib/settings` functions, never parsed or derived once at module load (the CMS preview overlays drafts per request; a value computed at import never sees them). Client scripts get values through `data-*` (D4). No Tailwind class is built from a content string: a content field picks from an enum that code maps to classes (as `accent` does). Every schema field has a `.describe()`.
- **Sections (D15).** A page that is a stack of sections (Inicio now; others when they grow) takes them from a `sections` list in its YAML, rendered by a registry. A new section is a schema branch plus a component, with no change to the page file.
- **One number (D11).** The only WhatsApp number in the repo is the test number `593986424406`, in `src/content/settings/whatsapp.yaml` `phone`. Every `wa.me` link goes through `whatsappTextUrl(phone, text)`; fixtures use the same number. The Reviewer checks that no other number and no hand-built `wa.me` link appears.
- **Merge policy (user, 2026-12-17).** The Lead merges a PR after the Reviewer clears it and the required checks are green. The user merges 1.3a, 1.5a, 1.5b and every PR that touches the cart or the checkout (`src/lib/cart.ts`, `src/lib/checkout/**`, `CartDrawer.astro`, `cart-view.ts`; 2.5a at least).
- **Dark mode (D12).** Each UI task checks its work in dark too: readable (AA contrast) and consistent, not pixel-matched. One dark screenshot per page is enough.
- **Every new `.ts` under `src/` gets a `*.test.ts` next to it** (coverage floors, no exclusions without the user). Logic goes in `.ts` modules; `.astro` files stay thin.
- **One page per task** in wave 2; a page task touches only the files section 4.2 gives it.
- **Visual check.** Each UI task ends with screenshots at 390 and 1440 (and one in dark) of what it built, attached to the PR (the Lead takes them with the preview tools if the builder cannot). The bar is "reads as the design" (D13): same layout, hierarchy, components, tokens and behavior as the PNG in `docs/handoff/export/png/`. Pixel differences are not findings.
- **Copy.** All visible text in Spanish, from `page-spec.md` and the HTML exports; never invented claims (brief section 3). Copy that is plausible but not exact is fine (D13).
- Tags: `[build]` runs `astro build` or e2e (one at a time when memory is tight), `[user]` needs Alejandro, `[shared]` touches a serialized file.
- **Drop order if late (D13, replaces the brief's):** content polish (the section 6c list), pixel review against the PNGs, Nosotros polish (2.7a beyond structure), TikTok embed (part of 2.2a). Never drop: wave 4, catalog, WhatsApp order, Spanish copy, SKUs, dark mode, motion (3.2a), the `producto` hero variant (2.9a: it shows a CMS-switchable design).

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
| D13 | Priorities: structure, then look and behavior, then content; review severity follows | decided (user, 2026-12-17) | all |
| D14 | Settings and shell copy become a `settings` content collection, read per render | decided (user, 2026-12-17) | 4.1a |
| D15 | Inicio is a list of sections in its YAML, rendered by a registry | decided (user, 2026-12-17) | 4.2a, 2.9a |
| D16 | One source per business value; list counts are ranges | decided (user, 2026-12-17) | 4.3a |

D5 and D6 were settled on 2026-12-16, the rest on 2026-12-17. D14 to D16 apply the user's priorities (D13); proposed by the Architect, accepted by the user on 2026-12-17.

## 4. Waves

### 4.1 Table

| Wave | Tasks | Goal | Closes when |
|---|---|---|---|
| 1 Data and shell (brief stage 1, Dec 17) | 1.0a, 1.1a, 1.2a, 1.3a, 1.4a, 1.4b, 1.5a, 1.5b, 1.6a | Real catalog, settings, number rule, tokens and components, split layout, page skeleton on Spanish routes | All merged; site builds with 108 products in the new shell |
| 2 Pages (brief stage 2, Dec 17 evening to Dec 18) | 2.1a, 2.2a, 2.3a, 2.4a, 2.5a, 2.6a, 2.7a, 2.8a, 2.9a | The 6 pages and the cart per design | All merged; order flow works end to end |
| 3 Polish and ship (brief stage 3, Dec 18) | 3.1a, 3.2a, 3.3a, 3.4a, 3.5a, 3.6a | SEO, motion, QA, CMS, deploy, README | Done-when list of section 1 holds |
| 4 Course correction (D13, run before the rest of wave 2) | 4.1a, 4.2a, 4.3a, 4.4a, 4.5a, 4.6a | CMS-ready reads, sectioned Inicio, swappable values, an early CMS run, a rebrand guide, one price per product | All merged; the 4.4a findings are tasks or closed |
| 5 Walkthrough fixes (owner's visual check, Dec 18) | 5.1a to 5.9a | Phone hero, WhatsApp icon, logo, tile focus, motion and focus ring, container, Producto, copy | All merged |
| 6 Second walkthrough batch (Dec 18) | 6.1a to 6.5a | Hero fit, Producto polish, menus, address and map, Combos card target | All merged |
| 7 Quality (Dec 18) | 7.1a, 7.1b | Mutation-driven tests: cart view, product order, text, robots and sitemap endpoints, Shopify cart. 7.1c (mutation level `diff`) is parked | Merged |

Waves 1 to 4 were the first run. Waves 5 (walkthrough fixes), 6 (second walkthrough batch) and 7 (tests) followed and are merged; see their task sections and the results table. The order list below is the historical order of waves 1 to 4 (at most 3 builders at once):

```text
now:     4.4a  CMS smoke run [user: writes in the AnangkeCMS checkout]   (no site files; parallel)
         4.5a  rebrand guide + token guard                               (docs + one test; parallel)
         user merges #25 (1.5b) and decides #26 (2.2a)
then:    4.1a  after #25            settings collection, per-render reads [shared] (user merges: cart copy)
         4.2a  after #26, 4.1a, and 4.4a's answer on nested unions       sectioned Inicio
         2.4a  after 4.1a           Producto
         2.5a  after 4.1a           cart drawer (user merges)
         1.0a  after 4.1a           layer rules (settings rule changes)
         4.3a  after 4.2a           single-source values, ranges, literal strings, 1.7a's structural items
         2.9a  after 4.2a           producto hero as a hero variant
         4.6a  after 4.1a           one price per product (from 4.4a); before or with 2.4a
wave 3   3.1a [shared] · 3.2a · 3.3a (after waves 2 and 4) · 3.4a [user] · 3.5a [user] · 3.6a
```

Page tasks do not need the shell tasks: they render inside the Layout on `main` and pass props. At most 3 builders at once; that cap binds more than the dependencies. The Dec 18 live date likely moves by a day; the hard limit (Dec 23) holds.

### 4.2 Shared files (serialize these)

- `package.json`, lockfile, `astro.config.mjs`, `tooling/**`, `.github/workflows/**`: only 1.0a, 1.2a (one npm script) and 3.1a; never two at once.
- `src/lib/commerce/{schema,types,content,shopify}.ts`: 1.1a only.
- `src/layouts/Layout.astro`: 1.5a, then 1.5b, then 3.1a (head tags). Page tasks never edit it; they pass props (`title`, `description`, `ogImage`).
- `src/lib/pages/schema.ts` (the union): 1.6a only. Page tasks edit `src/lib/pages/schemas/<page>.ts`.
- `src/styles/global.css`: 1.4a, then 3.2a.
- `docs/content-model.md`: each schema task edits its own section; rebase on `main` before pushing.
- `src/lib/checkout/whatsapp.ts`: 1.3a, then 2.5a.
- `src/lib/settings/**`, `src/content/settings/**`, `src/content.config.ts`, every component that reads settings or shell copy: 4.1a alone; later tasks only call its functions.
- `src/lib/pages/schemas/home.ts`, `home.yaml`, `src/pages/index.astro`, `src/components/sections/**`: 4.2a, then 4.3a, then 2.9a.

### 4.3 Source paths for briefs (absolute; outside the repo, read-only)

`<H>` = `C:\Users\aleja\DesignWork\StoreFronts\BioFitPro_project\handoff`. Never modify anything under `<H>`; copy into the repo.

- Catalog photos: `<H>\catalog\images\<handle>.webp` (108 files; never copy `raw\`).
- Site images: `<H>\assets\hero-lifestyle.jpg`, `goal-ganar-masa.jpg`, `goal-energia.jpg`, `goal-bienestar.jpg`, `credits.md`.
- Instagram: `<H>\assets\instaCaptures\Screenshot 2026-12-16 2013*.png` and the rest: exactly 6 files, use all (the user trimmed them). The Lead lists which are videos and the tile order in the 2.2a brief.
- Logo: `<H>\design\inputs\logo_transparent.png` (large transparent margin: crop to the visible area).
- Map: the repo copy `docs/handoff/export/Map Embeding.txt`.
- Content images: `image()` accepts `../../assets/products/<handle>.webp` from `src/content/products/<handle>.md`.

## 5. Tasks

Complexity hint for the Lead's model choice: S (low), M (standard), L (high: Claude Sonnet 5.5 on high, the user's rule in `Roles/Lead.md`).

### Wave 1: data and shell

#### 1.0a Layer rules in dependency-cruiser — after 4.1a (was: none) · `[shared]` · S · Foundation

Changed 2026-12-17 (D14): after 4.1a, `settings-access` covers only `src/data/settings/sku.json` (allowed importers: `src/content.config.ts`, `src/lib/commerce/**`, `scripts/**`); the rest of the settings are the `settings` collection, reached through `src/lib/settings`. Layer and browser-safe rules matter more now (D13 point 1): keep them `error`, not `warn`, unless `main` fails them.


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

### Wave 4: course correction (D13; runs now)

Why this wave: the code is well layered (commerce provider seam, Zod schemas, routes module, tokens, `data-*` for scripts), but four things limit reuse and the CMS. (1) Settings are parsed once at module load (`src/lib/settings/index.ts`), and `src/constants/components.ts` derives nav labels at load: AnangkeCMS overlays drafts per request through a proxy on each read, so edits to settings and shell copy never show in its live preview, and the editor gets no schema for `data:` JSON files (no labels, no validation; it guesses the form from the value). (2) Inicio's nine sections are fixed in `index.astro`: they cannot be reordered, hidden or reused from content. (3) Business values are repeated as literals in copy (`$30`, `6%` in `home.yaml`), and lists have exact counts (`.length(2|3|4|6|8)` in `home.ts`, `about.ts`), so content cannot grow or shrink. (4) Some strings are literals in components (`QuantityStepper` aria labels; English template labels on the product page). Contracts: PHASE-1-DESIGN 2.8 and 2.9.

#### 4.4a CMS smoke run — after none · `[user]` · M · Lead or a builder

- **Why:** D13 point 1; find what the CMS cannot handle while it is cheap to change. The CMS should accommodate the site, so CMS-side gaps go to the CMS backlog; only site-side oddities become site tasks.
- **Do:** with the user's OK (it writes in the AnangkeCMS checkout; commit nothing there unless the user says), follow AnangkeCMS `docs/own-site.md`: `npm ci`, `npm run site:deps -- <site repo>`, a preview config `preview-render-server/sites/biofitpro.config.ts` (`body: { products: 'shown', pages: 'hidden', categories: 'hidden' }`, `buildTimeFields: { 'data:src/data/settings/sku.json': ['*'] }`), a `cms.config.ts` whose `remote` is a local bare clone of this repo (as `cms.njx-store.config.ts` does; never the GitHub remote, so nothing is published), `npm run doctor`, `npm start`. Answer in the Result: does the build pass; do `products`, `categories`, `pages` list with their forms; does an edit of a product price, a page heading and a settings value (`whatsapp.json` header) show in the live preview; is an array of a discriminated union inside a branch of the `pages` union supported (needed by 4.2a; try it on a scratch branch of the bare clone if needed); which pages need `reload` (scripts that build DOM: listing sort, variant chips).
- **Done when:** the Result answers each question; each site-side problem is a task in this plan; each CMS-side gap is a line for the user.

#### 4.1a Settings and shell copy as a content collection — after #25 (1.5b) · `[shared]` · M/L · user merges

- **Why:** D14; PHASE-1-DESIGN 2.8. Gives the CMS a schema-driven form (labels, validation before save) and a live preview for settings and shell copy.
- **Do:** a `settings` collection (glob over `src/content/settings/*.yaml`, schema a discriminated union on `kind`), one file per today's JSON: `store`, `whatsapp`, `site`, `announcement`, `header`, `footer`, `nav-drawer`, `cart`, `product-card` (values unchanged; `thanks-modal` and `search` are gone after 1.5b). `src/lib/settings/index.ts` exports async readers (`getSettings(kind)` typed per kind, plus `getStore()`, `getWhatsApp()`); `whatsappForBrowser()` takes the values it needs. Replace `src/constants/components.ts` with pure helpers (`navLinks(header)`, `footerHelpLinks(footer)`) in `src/lib/site/links.ts` with tests; components call the readers in their frontmatter, and `commerce/index.ts` `checkoutUrl` reads the WhatsApp settings when called, not at import. Remove `src/data/components/` and the two settings JSON files; `sku.json` stays in `src/data/settings/` (build-time: `content.config.ts` and `sku:next` read it). Update `docs/content-model.md` (settings section), `docs/decisions.md` (D14), SYSTEM-DESIGN section 4 if wording drifted.
- **Done when:** a test per schema branch (the D11 `phone` cases move with it); a test over `src/` that fails if a module imports a settings or shell-copy file directly (only the collection reaches them); `npm run build` gives the same HTML for two sample pages as before (diff noted in the Result); the cart order still opens `wa.me/593986424406` with the right message.

#### 4.2a Inicio as a list of sections — after #26 (2.2a), 4.1a, and 4.4a's answer on nested unions · M/L

- **Why:** D15; PHASE-1-DESIGN 2.9. The client (or the next project) reorders, hides or adds sections from content.
- **Do:** `home.ts` becomes `meta` + `sections: z.array(z.discriminatedUnion('type', [...]))` with the nine branches of today (`hero` with `variant: 'lifestyle' | 'producto'`, `categories`, `featured`, `howToOrder`, `goals`, `combos`, `faq`, `offers`, `social`); each branch has `hidden` (default `false`) and an optional `anchor` (`faq` uses `preguntas`). `src/components/sections/SectionList.astro` maps `type` to today's components in `src/components/home/` (moved or kept; one map, typed so a missing branch fails `astro check`). The data each section needs from the catalog comes from one tested function in `src/lib/pages/sections.ts`. `index.astro` becomes Layout + `SectionList`. Migrate `home.yaml` without changing copy. If 4.4a says the CMS cannot edit a union array inside a union branch, fall back to a fixed object per section with `hidden` and `order` fields, and say so in the Result.
- **Done when:** tests: schema (each branch, unknown type refused, `hidden` honored), `sections.ts`; a test that the real `home.yaml` parses and has a section with anchor `preguntas` (the footer links to it); Inicio renders as before (screenshots at 390 and 1440); moving a section in the YAML moves it on the page (noted in the Result).

#### 4.3a Single-source values, ranges, no literal strings — after 4.2a · M

- **Why:** D16; swappable-content rule (section 2).
- **Do:** (1) copy names business values with placeholders filled from settings: `{threshold}`, `{surcharge}` in `home.yaml` and anywhere else (one `fillStore(text, store)` helper in `src/lib/text.ts` or `src/lib/settings`); (2) replace every `.length(n)` on content lists with a range the layout can take (chips 1–3, category tiles 4–12, steps 3–5, goals 1–4, combos 1–6, FAQ 1–12, Instagram tiles 3–9, about buttons 1–2, values 2–6; adjust if a layout cannot), and make each component lay out any count in range; (3) move every literal visible or aria string in components and scripts into content (`QuantityStepper`, and any left after 2.4a/2.5a); (4) 1.7a's structural items: blank list items in `toProduct`, the combos handle collision in `tienda/[categoria].astro`, a product with no category (breadcrumb), the `/about` example in `shared.ts`, a build check that category and product handles named in page copy exist; (5) from 4.4a: the store name lives once (the `site` settings document); page titles take it by placeholder (`product.yaml` `metaSuffix` and `not-found.yaml` still say "njX Shop"), and `Footer.astro`'s literal "BioFitPro" goes (from 4.5a).
- **Done when:** tests for the fill helper and the new ranges (lowest and highest count parse; one beyond fails); a test over the real page YAML that fails on a literal `$<threshold>` or `<surcharge>%`; screenshots of Inicio with the smallest and largest counts of two lists (noted, not attached for every list).

#### 4.6a One price per product — after 4.1a · M

- **Why:** 4.4a found two editable prices per product in the CMS form: the product's `price` ("the lowest variant price") and each variant's `price`. An editor who changes one leaves the other stale (D16: one source per value).
- **Do:** in content mode the product-level `price` is derived, not stored: `toProduct` sets it to the lowest variant price (available variants first; all variants if none is available); the content schema makes it optional and the 108 product files drop it (a one-off script or the import, run once and checked by a diff that only removes `price:` blocks). Shopify mode keeps its own `price`. `compareAtPrice` stays on the product. The importer stops writing `price`. Update `docs/content-model.md`.
- **Done when:** tests: derived price with one variant, several, an unavailable cheapest variant, and a file that still has `price` (ignored with a build warning, or refused: say which in the Result); cards, listing sort by price and the product page show the variant price; Shopify tests unchanged.

#### 4.5a Rebrand guide and token guard — after none · S

- **Why:** D13 points 1 and 2: the site's look must be swappable for another client.
- **Do:** `docs/theming.md`: where each design value lives (the theme tokens in `src/styles/global.css` from `biofitpro-theme.css`, fonts, logo, category accents and their enum, dark tokens), and the steps to rebrand. A test that scans `src/components`, `src/layouts`, `src/pages` and fails on a color literal (`#rgb`, `#rrggbb`, `rgb(`, `hsl(`, arbitrary `[#…]` classes) outside the theme file.
- **Done when:** the test passes on `main` (or names the files to fix, fixed in the same PR if small); the guide's steps were tried once by changing one token and seeing it across pages (noted in the Result).

### Wave 2: pages

Each page task: its schema module, YAML (Spanish copy from the HTML export), page file, section components under `src/components/<page>/`, its section of `docs/content-model.md`, screenshots at 390 and 1440.

#### 2.8a Inicio schema and YAML — after 1.6a · S

- **Why:** one owner for the whole `home` schema so 2.1a, 2.2a and 2.9a only add components.
- **Do:** `src/lib/pages/schemas/home.ts` and `src/content/pages/home.yaml` with all 9 sections' fields per PHASE-1-DESIGN 2.5 and Spanish copy from `inicio-desktop.html`; the `home` section of `docs/content-model.md`.
- **Done when:** schema test; `npm run build` passes.

#### 2.9a Inicio hero variant `producto` — after 4.2a (was: 2.1a) · S/M (no longer droppable: D13 point 2)

- **Do:** the `producto` hero (packshots + featured product card), selected by the hero section's `variant` (4.2a). Both variants share the hero's copy fields; a variant adds only what it needs.
- **Done when:** switching `variant` in `home.yaml` switches the hero; screenshots read as `inicio-desktop.png` and `inicio-mobile.png` hero.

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

#### 2.4a Producto — after 4.1a (was: 1.6a, 1.2a, 1.4b) · M

- **Why:** page-spec section 3; D13, D14.
- **Do:** `product` schema; the page file stays thin: `producto/[handle].astro` reads the product at render time by handle (keep that: the CMS preview needs it) and composes section components in `src/components/product/` (gallery, info, assurance, related, description). Gallery (main image capped per 2.2, badge), info (brand, title, price + promo pill, size · servings, variant chips with the `variantKind` legend, combos show `includes` instead, benefits list, quantity stepper, "Agregar al carrito", "Pedir por WhatsApp" with product, variant, qty), assurance row (a list in the YAML, range 0–4), related (count from the YAML, same category, excluding itself), Markdown description. Variant and quantity logic in `src/lib/catalog/variant.ts` and a `src/lib/ui/` module; the chips and gallery are rendered by the server and the script only switches state and attributes (no DOM built from data), so the CMS preview can patch the page (4.4a); the cart line and the WhatsApp text come from the same function. Every label, legend and aria text from the `product` page copy (no literal strings; the template's English labels go). Settings through the 4.1a readers. Product JSON-LD is 3.1a's.
- **Done when:** a happy-dom test of the variant/quantity script (chip switch updates SKU and price; WhatsApp link updates); a flavor product, an option product and a combo render correctly; screenshots read as `producto-*.png`.

#### 2.5a Cart drawer and order message — after 4.1a (was: 1.5b) · M · user merges

- **Why:** page-spec section 4; brief section 7; D14.
- **Do:** keep the cart provider-neutral: the drawer renders cart state and calls the checkout adapter (`commerce.checkoutUrl` today, the WhatsApp adapter), so a Shopify or payment checkout later replaces the adapter, not the drawer. All drawer copy from the `cart` settings document (4.1a) through `data-*`. `CartDrawer.astro` and `src/lib/ui/cart-view.ts` per design: 480 px right drawer, bottom sheet on mobile, free-shipping bar (`shipping.ts`), lines with thumbnail, variant text, stepper, line total, subtotal, shipping ("Gratis" or "Se confirma por WhatsApp"), total, "Enviar pedido por WhatsApp", "Seguir comprando", payment note (6 % card/PayPal). Message tests of PHASE-1-DESIGN 2.4. Cart badge pop on add. Import `src/lib/cart.ts` one way only in `CartDrawer.astro` (4.4a: it is imported both statically and dynamically, a build warning).
- **Done when:** message tests pass; a happy-dom test of `cart-view.ts` (add, change qty, remove, threshold crossing); manual: a 3-item cart opens `wa.me/593986424406` with the right message; screenshots match `carrito-*.png`.

#### 2.5b Cart drawer "Vaciar" button — after 4.3a · S · user merges

- **Why:** the user wants the empty-cart button back (2.5a removed it, reading the page-spec header as title + close only; decided by the user 2026-12-17).
- **Do:** a small "Vaciar" text button in the cart drawer header (beside the title, before close), shown only when the cart has lines. It empties the cart and re-renders the empty state; focus moves to the close button. Label and aria text from the `cart` settings document (restore `clearLabel` / `ariaClear` keys), reaching the script through the existing `data-cart-copy`. No confirmation dialog.
- **Done when:** a happy-dom test in `cart-view` (button hidden when empty, shown with lines, click empties the cart and storage, badge hidden); schema test for the two keys; screenshots of the drawer header at 390 and 1440.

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

#### 3.2a Motion — after wave 2 · S (no longer droppable: D13 point 2)

- **Do:** the page-spec motion list in CSS (`global.css`) plus `src/lib/ui/reveal.ts` (IntersectionObserver, once); everything off under `prefers-reduced-motion`.
- **Done when:** reduced-motion check noted; no CLS added (Lighthouse).

#### 3.3a QA pass — after wave 2 · Lead + Reviewer (not coding)

- **Do (D13 order):** (1) structure: the CMS run of 4.4a again on the finished site (every page, setting and section editable with live preview), layer rules green, no literal strings or color literals; (2) behavior: Lighthouse mobile on Inicio and Producto (≥ 85, CLS < 0.05), keyboard and focus pass, dark-mode pass of every page, motion with and without reduced motion, link check of `dist/`, a full order on the test number; (3) look: every page and the cart at 390 and 1440 reads as the PNGs (layout, hierarchy, components; not pixels). Structure and behavior findings become tasks `3.<n>a`; look findings become tasks only when a section reads wrong; content findings go to the section 6c list.
- **Done when:** the task findings are closed or moved to SYSTEM-DESIGN backlog with the user's OK; the 6c list is handed to the user.

#### 3.4a CMS hookup — after wave 2 · `[user]` · M

- **Do:** brief section 9, starting from 4.4a's configs and findings. The CMS-side files (`preview-render-server/sites/biofitpro.config.ts`, `cms.config.ts`) live in the AnangkeCMS repo: ask Alejandro before writing or committing there. `uiHints` with the Spanish labels of `docs/content-model.md` (including the `settings` collection and each `sections` branch), `body` and `buildTimeFields` from 4.4a, `reload` for pages whose scripts build DOM (4.4a: `/`, `/tienda/`, `/tienda/<categoria>/`; check `/producto/<handle>/` after 2.4a; the cart drawer alone is no reason to reload every page: at worst a patched preview shows the cart empty until a reload), `hidden: true` hints for fields editors must not touch (`id`, `descriptionHtml`, `reviewNote`, `catalogPage`, variant `id`). The preview config left uncommitted by 4.4a in the AnangkeCMS checkout is the starting point. Check list of the brief.
- **Done when:** one edit each of a price, a benefit, a setting and a section's order previewed, then published as one commit on the real repo.

#### 3.5a Deploy — after 3.1a · `[user]`

- **Do:** brief section 10. Alejandro creates the Cloudflare Pages project and the CNAME. Env: `COMMERCE_PROVIDER=content`, `CHECKOUT_PROVIDER=whatsapp`, `SITE_URL`, Node version. The live demo links to the test number (D11); the client's number comes later as a CMS edit of `phone`.
- **Done when:** the live site builds from `main`, every page loads on the subdomain, and the built HTML links to `wa.me/593986424406` (read the HTML, do not click).

#### 3.6a README — after wave 2 · S

- **Do:** brief section 11 last item: run, env vars, content layout, how to change the WhatsApp number (CMS, `phone`), SKU rules (`sku:next`), adding a product, running the CMS. Plus (D13): how to add a section type (4.2a), how to rebrand (link `docs/theming.md`), how to switch the commerce or checkout provider, and that the catalog import is a one-time seed: after the CMS owns the content, re-running it overwrites CMS edits.

### Wave 5: walkthrough fixes (the owner's visual check, 2026-12-18)

Source: the owner's findings from `internal/Reviews/WALKTHROUGH-2026-12-17.md`. Already done: 5.1a/5.1b/5.1c hero, 5.2a WhatsApp icon (22 px everywhere, also in the cart drawer), logo and menu Carrito, 5.3a tile focus ring, Goals card, Instagram card, offers helper line. 5.4a (fade-up motion, dark focus token, HowToOrder gap, Social rows) merged (#49). Every task of waves 5 and 6 is merged; the results are in table 6b. Tasks below were split by file so three can run at once. Max three at a time; no shared files between them.

- **5.2b WhatsApp glyph from a reference set** · queue (a slot frees) · S: the owner still finds the redrawn icon off. Replace the `whatsapp` path in `icon-paths.ts` with the brand glyph from Bootstrap Icons (`whatsapp`, MIT) or Font Awesome Brands (`whatsapp`, CC BY 4.0, needs credit); filled, 22 px, button sizes unchanged; credit in `src/assets/site/CREDITS.md` or the project credits file. Files: `icon-paths.ts` (+test), Icon.astro only if filled needs it.
- **5.4b Hero entrance** · after 5.4a · S: wire the hero pieces to the reveal system (`HeroLifestyle.astro` only).
- **5.5a Click targets and one focus style** · after 5.4a · M: findings 1 (Contacto cards: whole card is the link), 2 (footer number to a `wa.me` link, address to a map link), 3 (44 px hit area on footer links, "Ver todos", "Ver toda la tienda", "Ver proteínas/creatinas/bienestar"), 5 (one focus style for header, footer, logo, theme and cart buttons, text links: a base `:focus-visible` rule in `global.css`), 12 (footer: Tienda column in two columns on desktop; on phone the top 6 plus "Ver toda la tienda"; no wrapped phone number or product name). Also the Contacto hours on one line and the Goals hover/focus shadow transition (add `box-shadow` to the shown transition list in `global.css`). Files: ContactCards, Footer, Header, ThemeToggle, CategoryTiles, Featured, Goals, global.css.
- **5.5b Inicio polish** · after 5.4a · M: 4 (Combos title links get the card ring, no `outline-none` without a replacement), 7 (Combos cards: lists aligned from the top, no dead gap above the price), 11 (card title rows aligned when the brand line is missing), 15 (each section owns its separation; no double gaps), offers validation message "Escribe tu número de WhatsApp." Files: Combos, ProductCard, SectionList, Offers and its validator.
- **5.5c Contacto and Nosotros** · after 5.4a · M: 6 (form stretches or sits sticky beside the six cards), 9 (Nosotros intro gets a right-hand panel from existing assets and copy; no invented facts).
- **5.6a Producto** · after 5.4a · L, user merges (add to cart): 17 (phone: fit brand, title, price, flavors and first benefit in 664 px; the owner's tested CSS list; sticky "Agregar al carrito" on phone), 8 (desktop: sticky plinth), 10 (related shows 4 cards, 2 on phone). Files: product page, ProductGallery, ProductInfo, ProductRelated, Breadcrumb, AnnouncementBar.
- **5.7a One shared container** · after 5.5 and 5.6 · M: 16 (one container width and gutter for header, footer and every page; the left edge no longer jumps).
- **5.8a Wave 5 cleanup, UI** · after 5.7a merges · M: Combos price row option D (owner's choice, 2026-12-18: price rows aligned at the bottom with a thin divider above them); Contacto WhatsApp and Teléfono cards get distinct accessible names; 44 px hit area for "Ver todos los combos" and the Social handle link; nav-drawer close button 44 px; empty brand row on ProductCard `aria-hidden`; footer Tienda in two columns from `lg` (1024) instead of 1200; close the 7 px header overshoot at 821-840 px. Files: Combos, ContactCards, Social, NavDrawer, ProductCard, Footer, Header.
- **5.8b Wave 5 cleanup, infrastructure and docs** · after 5.7a merges · S/M: an inline `<head>` pre-hide (a `js` flag) so the reveal state is set before first paint (removes the possible flash; keeps the `producto` hero h1 out of the LCP delay); harden `isImageMetadata` against `null` and `NaN` with test rows; icon test guard that the WhatsApp path and transform are the upstream ones; trademark note in `CREDITS.md`; docs: `docs/content-model.md` (`announcement.phoneText`, `nav-drawer.cartLabel`), the container line in `design-system.md` ("1216 px wide including gutters; content 1168 px from sm"). Files: Layout, reveal.ts (+test), global.css (one rule), `src/lib/pages/index.ts` (+test), `icon-paths.test.ts`, CREDITS.md, docs.

### Wave 6: second walkthrough batch (owner, 2026-12-18; confirmed by the Architect)

- **6.1a Inicio phone hero fits the screen** · M: both buttons fully visible at 390x664 (and 360x640 if possible). Levers in order: smaller band through `--hero-band` (now 270 px), tighter phone gaps, buttons smaller or side by side, hide the chips on phone (last lever; they stay in content and show from `md`). No copy cut. Files: `HeroLifestyle.astro` (`HeroProducto.astro` only where the same rule applies).
- **6.2a Producto** · M: badge clearance (about 40 px top padding in the photo area, phone only); trust row on one line at 1440 ("Envío gratis +{threshold}"; if the three copies in `product.yaml` are one purpose, one key, else note it); related "Ver más" as an inline link with a 44 px hit area, reusing the SectionHeading link. Files: ProductGallery, ProductAssurance, `product.yaml` (+schema), ProductRelated.
- **6.3a Menus** · M, owner merges (cart drawer): phone nav drawer: no empty space above Carrito and WhatsApp; theme toggle, nav close and cart drawer close are 44 px real size. Files: NavDrawer, CartDrawer (close button only), ThemeToggle.
- **6.4a One rule for the address** · M/L: footer address to `/contacto/#mapa`; Dirección card stretched link to the map on the same page; `id="mapa"` on the wrapping section (not a reveal target) with `scroll-mt-24`; "Cómo llegar" pill with the map-pin icon opens Google Maps (`storeMapUrl`) in a new tab and is the fallback if the iframe fails; `CONTACT_MAP_ANCHOR` and `routes.contactMap()` in `src/lib/routes.ts` used by ContactMap, Footer and ContactCards with a test; `!1sen` to `!1ses` in both places of `mapEmbedUrl` (revert and say so if Google ignores it). 3.4a needs a Spanish `uiHints` label for the new "Cómo llegar" field.
- **Credits page (after the demo; owner decision 2026-12-18):** a small `/creditos/` page linked from the footer's bottom line next to "© {year} {store} EC. Precios en USD." (muted text, 44 px hit area, focus ring), built from the Bootstrap Icons MIT text and the WhatsApp trademark note already in `src/assets/site/CREDITS.md`, plus the fonts and the "demo photos" note; footer label in `footer.yaml`, sitemap entry, `uiHints` label in the CMS task. Replace the AI-generated photos before launch.
- **Watch list:** a light wordmark for dark mode when a light logo is available (the halo is the accepted compromise).

### Wave 8: owner's third walkthrough (2026-12-18)

Source: the owner's third check on the phone. Done: 8.1a docs audit fixes (#68), 8.2a Producto 390 tweaks (#70), 7.1a and 7.1b tests (#66, #67).

- **9.1a to 9.3a Product search** (Architect design, owner confirmed: header icon on every page plus a field on Tienda; popular terms picked by the Lead). 9.1a core (#72) and 9.1b settings (#71) merged; 9.2a header panel and 9.3a Tienda field in progress. Design in the Architect thread: static `search-index.json` (fetched once on first open), accent-insensitive prefix-AND matching with five tiers, min 2 characters, 6 rows, `?q=` on the shop page, ARIA combobox, copy in `search.yaml` and the collection page YAML.
- **9.4a "Envío gratis" badge derived from price** (owner, 2026-12-18, option B). Finding: the badge on the cards came from a hand-set `freeShipping` flag in 5 of 108 product files (all under $30), while the offer is free shipping from `freeShippingThreshold` ($30) on every order; it looked arbitrary. Decision: drop the hand flag and show the badge on a card when one unit already reaches the threshold (the price shown, or the "Desde" price, is at or above `freeShippingThreshold` from the store settings; 11 products today). Scope: `card.ts` (badge from price and threshold), remove `freeShipping` from the product schema, types, content mapping, the import script and its test, the 5 product files, `docs/content-model.md`; tests. Done when: the badge shows on exactly the cards at or above the threshold, follows a changed threshold, and the field is gone everywhere.

## 6. Watch list

- `content-model.md` rebase conflicts between page tasks: if they repeat, split it per page.
- Lighthouse on Inicio with the TikTok embed: if it costs more than 5 points, load `embed.js` on interaction or when the section scrolls into view.
- Cards for 108 products on `/tienda/`: if HTML weight hurts LCP, render only the first 12 and fetch the rest from a static JSON (a new task).
- Long WhatsApp URLs (30+ lines): watch the logged length in the message tests.
- **Reviewer thread context overflow (2026-12-19).** After 77 runs the Reviewer thread (`c51d02e0`) failed with "Prompt is too long" in the middle of a queue of three review requests (#73, #74, #75); the requests sent during that run were lost and the thread was compacted. Handling: the Lead noticed from the missing verdicts, read the thread, and re-sent all three briefs in full (the compacted thread no longer holds earlier context). Prevention: send each review as one self-contained message; queue at most two at a time; ask the Reviewer to keep tool output small; if a Reviewer run ends without a verdict, read the thread before assuming it is still working; consider a fresh Reviewer thread (with a short handoff) before a long run of reviews.
- **Owner's handoff file edited by a task (2026-12-19).** 9.4a removed the `freeShipping` key from `docs/handoff/catalog/products.json` (not named in its brief) because the field no longer exists. The owner chose to keep that edit. Rule stays: tasks do not edit `docs/handoff/**` unless the brief names the file or the owner approves.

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
| 2.3a Tienda, Categoría, Combos | #24 | `d1e019d` | Done, no Required. Open: focus after "Ver más", list semantics for the grid, descriptions for 12 categories, CLS check in QA. |
| 1.5b Layout data and removals | #25 | `a4ad2ca` | Done (user merge). Default checkout is now `whatsapp`; `favicon.svg` added; `escapeHtml` for cart lines. Declined: Codex P2 on migrating the old cart key (new store, no returning visitors). Open: no-flash theme and full cart flow not checked in a browser (QA). |
| 2.2a Inicio part 2 | #26 | `fcfab06` | Done after 1 review round (goal alt texts). User decision (2026-12-17): the second phone number visible in the Instagram screenshots stays as is (owner's public posts). Open: all 6 tiles flagged as video; offers placeholder shows a local format next to the country-code hint. |
| 4.5a Rebrand guide and token guard | #27 | a467721 | Done after 1 review round (scanner missed hex in Tailwind arbitrary values and 4/8-digit hex). Open: `Footer.astro` hardcodes "BioFitPro" (4.3a); Tailwind default palette and `white`/`black` utilities are unguarded. |
| 4.1a Settings as a collection | #28 | 70174c8 | Done, no review round needed (Reviewer: no Required). 3 checks green. 0 HTML differences across 127 pages; 387 `wa.me` links all use 593986424406. User merged (cart copy). Open: `docs/theming.md` still names `SITE.name` (4.3a); `access.test.ts` misses `import.meta.glob` and variable collection names; Layout awaits could use `Promise.all`. |
| 1.0a Layer rules in dependency-cruiser | #29 | 6310e57 | Done after 1 review round (optional, applied by the Lead: type-only imports allowed via `dependencyTypesNot`, so `lib-not-to-ui` and `browser-safe` are `error`; tests excluded from `lib-not-to-ui`). Rules: `lib-not-to-ui`, `components-not-to-pages`, `browser-safe`, `settings-access`; each proven with a reverted bad import. 3 checks green. Open: depcruise does not read `.astro` frontmatter; `npm run depcruise` scans `src` only, so the `scripts/**` exception is untested. |
| 4.6a One price per product | #30 | 42d53cc | Done, no Required. 3 checks green. Product price derived from the lowest variant (available first); a stored top-level `price` in a local file is refused by the schema. 108 files drop only the price block; Reviewer verified by script that every derived price equals the old stored one. Shopify unchanged. Open: CMS product form must leave out `price` in local mode (3.4a); `lowestVariantPrice` assumes one currency (comment); two tests with near-identical names. |
| 4.2a Inicio as a list of sections | #31 | 2060d35 | Done, no Required. 3 checks green. Reviewer built main and the PR: `dist/index.html` identical apart from `scroll-mt-24`. `sections` list of 9 types with `hidden` and `anchor`; `shownSections()` in `src/lib/pages/sections.ts`; `SectionList.astro` map with `satisfies`. Open (to 4.3a): refuse duplicate anchors (`superRefine`); say in the `anchor`/`hidden` descriptions that the footer links to `preguntas`. Other: no `@astrojs/check` in the gates (Architect, tooling); `@ts-expect-error` on the `js-yaml` import in a test; `producto` hero variant renders lifestyle until 2.9a. |
| 2.4a Producto | #32 | 587fc23 | Done after 1 review round (Required: "Agregar al carrito" did not open the drawer; fixed by writing `data-cart-line` + `data-quick-add` on the add wrapper, so the drawer's handler adds and opens). Optionals done: single non-default variant title shown; WhatsApp settings read from `<body>`. 3 checks green; Reviewer verified in a browser (whey Oreo ×3 → drawer, cart, message). Open: `QuantityStepper` literal aria and `metaSuffix` " — BioFitPro" (4.3a); dead `[data-qty-input]`/`[data-variant-picker]` branch in CartDrawer (2.5a). Content for the user: title not italic, no cart icon on the button, no thumbnails or size chips (no data). |
| 2.9a Inicio hero variant `producto` | #34 | 41b511b | Done, no Required. 3 checks green. Reviewer built with `variant: producto` at 1440/390, light and dark. `Hero.astro` picks `HeroLifestyle` (old hero, pure move) or `HeroProducto`; optional `packshots` (1–2 handles) via `heroPackshots()`. Shipped variant stays lifestyle. Open (to 4.3a): `drop-shadow-[...rgba(...)]` literal in `HeroProducto.astro:75` should be a token, and the color-literal guard misses `_rgba(` in arbitrary values (use `(?<![A-Za-z0-9])` instead of `\b`, add a test); `producto` without packshots should be refused (`superRefine`); packshots resolve even for lifestyle. |
| fx Worktree script safety (user-approved, from the Architect's diagnosis) | #35 | 2ab5911 | Done, no Required (Architect review; verified on real Windows junctions). `remove` unlinks, refuses if any link remains (even `--force`), deletes with `fs.rmSync`, then `git worktree prune`; never `git worktree remove`. Refuses the main checkout; `link` needs an explicit folder; own-install worktrees removed when no link remains. 1 optional round applied. Open: docs don't say that a rerun after a partial delete needs `--force` (safe: links still refused); Architect ports to DevTemplate and AnangkeCMS. |
| 2.5a Cart drawer and order message | #33 | 6cc6a7f | Done, no Required; user merged (cart). 1 follow-up round to drop the dead qty/variant-picker branch after 2.4a. 3 checks green; Reviewer drove the drawer in a browser (add/open, threshold bar, 3-line cart → `wa.me/593986424406` with the right message, Escape/focus, `inert`, escaping, AA contrast). Drawer CSS moved into the component; copy from `cart` settings via `<body data-cart-copy>`; double-import warning gone. Open: drawer still branches on `data-checkout` (move to one `checkoutAction` in `src/lib/checkout`: follow-up after 4.3a); `CartCopy` is `Record<string,string>` (key-typed table). Content for the user: no "Chocolate · 4 lb" size under the title, no check after "¡Genial!", no header divider, thumbnails cropped. |
| 4.3a Single-source values, ranges, no literal strings | #36 | a804452 | Done after 1 review round (Required: 404 page still English; fixed by the Lead). User merged (touches CartDrawer). 3 checks green. `fillStore`/`storeValues` fill `{store}`/`{threshold}`/`{surcharge}`; a test fails on a literal threshold or surcharge in any page/settings YAML; ranges in `home`/`about` tested at both ends; Reviewer built min/max/odd counts at 390/1440, light and dark: no overflow. Literal strings to content (stepper aria, card badges/counts); `productCrumbs`; catalog-link check; store name once; duplicate anchors and producto-without-packshots refused; `drop-shadow-packshot` token; guard catches `_rgba(`. Open: "BioFitPro" literal in WhatsApp templates, `askMessage`/`orderTemplate`, about prose, contact prefill (fill via `fillStore`); fill the title suffix only, not the product title; combos cap 3 in code (say so in `.describe()`); `getPageChecked` helper for the link check. |
| 4.3b 404 page in Spanish (4.3a's Required fix, left out of the #36 merge) | #37 | be4cc1f | Done. GitHub merged #36 at bf7f70b before the fix commit registered; the Lead cherry-picked it. 3 checks green. Lesson: before a user merge, confirm the PR head SHA matches the last pushed commit. |
| 3.1a SEO | #39 | 2d8442e | Done, no Required. 3 checks green. Reviewer built with a custom SITE_URL and audited all 127 heads: no placeholder leaks, every page has title/description/canonical/og/twitter, sitemap 126 = pages (404 excluded), robots follows SITE_URL, JSON-LD parses on all 108 products. Titles fill only the suffix (4.3a follow-up). Open: 404 needs `noindex` and no canonical (small Layout prop); build warning when `SITE_URL` is unset in production + `.env.example` line (3.5a); Rich Results test after deploy (maybe `AggregateOffer`); `og:type` product; description fallback from product facts. Content: branded 1200×630 share image; duplicate title "Combo Chupapanza" (2 products). |
| 2.5b Cart drawer "Vaciar" button (user request) | #38 | 23a12b8 | Done after 2 review rounds (round 1 Required: initial focus landed on "Vaciar" — `createDrawer` now takes `initialFocus`, cart passes close; round 2 Required: `inline-flex` overrode `hidden`, so the button showed with an empty cart — fixed by the Lead). User merged. 3 checks green. Reviewer verified in a browser: hidden when empty, 54 × 32 px with lines, click empties cart and storage, focus always on close. Open: the happy-dom test checks the class, not the computed display. |
| 3.2a Motion | #40 | 91f359e | Done after 2 review rounds (round 1: 5 optionals applied — no above-fold flash, threshold 0 + rootMargin, `initReveal` in Layout, nav shadow, Chromium-only note; round 2 Required: `invisible` on the closed nav drawer blocked focus on open — fixed by the Lead by translating further instead). 3 checks green. Reviewer: content never hidden without JS; CLS 0 measured on Inicio; reduced motion verified by reading only. Skipped: thumbnail crossfade (one image per product). Open: Lighthouse and a reduced-motion run in a browser (3.3a); producto hero rise-in delays LCP a little. |
| 3.6a README | #41 | 47e30af | Done after 1 review round (Required: SKU rule and the `.env.example` pointer were wrong; fixed by the Lead, plus CMS run notes). 3 checks green. Reviewer checked every claim against the code and AnangkeCMS `docs/own-site.md`. Open: `docs/content-model.md` still names `/products/` and `/collections/` routes. |
| 3.6b `.env.example` SITE_URL (user edit) | #42 | f6daaa1 | Done. The user wrote the line (agents cannot read the file). Open: two stale comments there (WhatsApp settings path; checkout default is `whatsapp`, not none) — user's edit. |
| 3.3a QA | #43 | 4d62093 | Done after 1 review round (Required: skip link, WCAG 2.4.1; added with `skipLabel` in header settings). 3 checks green. Lighthouse mobile perf 98–99, a11y/BP/SEO 100 on Inicio/Producto/Tienda; CLS 0 (TikTok scroll CLS 0.206 → 0 via reserved height); `dist/` 8,373 links, 0 broken; 495 `wa.me` links all to 593986424406; full order message right (not sent); dark, keyboard, drawers, reduced motion, forms checked in Chrome. Fixes: tile/chip count contrast, listing card h2, eager logo 1x/2x, aria-live count. Open: browser test files not written (no browser test tool; Playwright is the user's call); focus after "Ver más"; cart focus returns to header button; empty-cart free-shipping bar (user's look call); TikTok reserved box stays empty if the embed is blocked; look pass vs every PNG left to the user's walkthrough. |
| 5.3a Inicio sections (walkthrough findings) | #44 | 7513508 | Done, no Required (1 review, 3 checks green). Tile/chip focus ring uses `shadow-[var(--shadow-focus)]`; Goals card fully clickable; 64 px above Combos; Instagram tiles taller at md+ (2 cols md, 3 lg); "593 en Ecuador" sentence removed. Open: `--shadow-focus` dark defect remains in Button, Input, ProductCard, shop chips; HowToOrder `pb-16` double gap; Instagram grid fixed rows (`md:auto-rows-fr` for 3 or 9 posts); user look call: tall tiles vs squares. |
| 5.1a Hero shorter, card moved | #46 | 23aa30f | Done after 1 review round (Required: card covered a chip at 768-1050 px; now shown from 1280 up). 3 checks green. Hero frame 600 -> 520 px at md+; photo anchored to top; card bottom-right. Open: phone hero (copy over the face at 390) needs the user's layout call; `HeroProducto` still ~656 px tall if enabled. |
| 5.1b Phone hero, photo band fading into copy (option C) | #47 | c1ec0e7 | Done, no Required (1 review, 3 checks green). Phone only (below md), md+ identical to main. Hero 696 px at 390 (target 640-680). User tests it; fallback is reverting this merge (option A). Open: 360x700 first button 9 px under the fold; band/fade offsets are magic numbers in three places. |
| 5.2a WhatsApp icon, logo, mobile Carrito (walkthrough findings) | #45 | 46e4b20 | Done after 2 review rounds (round 2 Required: the dark logo halo lost to an unlayered `.dark img` rule and `color-mix(` failed the color-literal test; now one `.dark img[data-logo]` rule in global.css). User merged (cart drawer). WhatsApp icon redrawn, 22 px in all buttons with unchanged button sizes; transparent logo 273 -> 7 KB; Carrito button in the phone menu. Open: `docs/content-model.md` lacks `cartLabel`; the Carrito button clicks the header's `#cart-button` (coupling); `ICON_SIZE` shared by all button icons. |
| 5.1c Phone hero, face clear of the copy (second try) | #48 | 5d45493 | Done, no Required (1 review, 3 checks green). User merged. Band 270 px with no scrim over the face; one `--hero-band` property; hero about 766-790 px at 390 (main was 720). md+ identical. Open: optional comment that the image is 1.8x the band; at 390x700 the first button is 23 px under the fold. The hero entrance animation waits for this merge (5.4b). |
| 5.4a Fade-up motion, focus token, small fixes | #49 | 0194802 | Done, no Required (1 review, 3 checks green). Rich (28 px / 700 ms: Inicio, Nosotros, Contacto, 404) and calm (14 px / 500 ms) reveals, stagger 70 ms x 5, on-load reveal; `--shadow-focus` dark fixed; HowToOrder gap; Social rows. Open: Goals cards lost the hover/focus shadow transition (the shown transition lists opacity and transform only; fix in 5.5a); Social with 3 posts gives 167x532 slivers; a tiny inline `js` flag would avoid a possible flash on slow networks; hero entrance is 5.4b. The Reviewer could not judge the feel (hidden tab): the owner scrolls each page type. |
| 5.4b Hero entrance on the reveal system | #55 | 914de06 | Done, no Required (1 review, 3 checks green). Hero copy, buttons, chips, card reveal in sequence (0, 70, 140, 210 ms) in both hero variants; the photo is never hidden (LCP unchanged on the shipped lifestyle variant, CLS 0); the card is now after the copy in the DOM (better reading and tab order). Open (optional): an inline head script that sets the pending state before first paint would remove the possible flash on slow script loads and keep the h1 out of the LCP delay if the `producto` hero is ever shipped (there its h1 is the LCP and waits about 1 s in the hidden-tab test). Reviewer had no real throttling (Chrome DevTools did not connect): flash risk unmeasured. |
| 5.5b Inicio polish (Combos, card titles, section rhythm, offers copy) | #50 | 09fad21 | Done, no Required (1 review, 3 checks green). One wrapper (`SectionList`, `flex flex-col gap-16`) owns the 64 px rhythm (normal, hidden and swapped sections all 64 px); Combos card focus ring; ProductCard reserves the brand row; "Escribe tu número de WhatsApp.". Open (owner look): Combos price rows no longer align across cards and the shorter card has ~84 px empty under its price (restore `mt-auto` for aligned buttons, or `self-start`); the offers field still accepts 8-15 digits though the message no longer says so; optional `aria-hidden` on the empty brand row. |
| 5.2b WhatsApp glyph from Bootstrap Icons | #53 | e71b4bd | Done, no Required (1 review, 3 checks green). Bootstrap Icons `whatsapp` (MIT), filled, path identical to upstream; full MIT text in `src/assets/site/CREDITS.md`; button sizes unchanged. Open (optional): a guard test that the path is the upstream one; a trademark note and a credits link in the built pages (MIT asks the notice to travel with copies). |
| 5.5a Click targets, one focus style, footer | #52 | 44c705d | Done after 1 builder fix round (double ring on stretched-link cards; `data-card-link` marker) and 1 review, no Required. 3 checks green. Whole-card Contacto links; footer number to `wa.me` and address to a Maps link; 44 px hit areas; one `@layer base` focus ring (forced-colors outline outside the layer); footer Tienda in two columns (desktop) and top 6 plus "Ver toda la tienda" (phone); Goals hover shadow restored. Audited one ring per stop on 7 pages at 1440 and 390, light and dark. Open (optional): Contacto WhatsApp and Teléfono cards announce the same name (add the label to the accessible name); other small targets ("Ver todos los combos" 20 px, "Pedir combo" 40, Social handle 21, logo 42, header WhatsApp 40, nav-drawer close 40); forced-colors not run in a browser; footer Tienda is one long column at 821-1199 px. |
| 5.6a Producto: phone fold, sticky add bar, plinth, related | #51 | b0198a2 | Done after 1 review round (4 optional fixes by the builder) and 1 re-check, no Required. User merged (cart). Phone: shorter announcement (`phoneText`, optional with fallback to `text`), photo 200 px, tighter gaps, back link, sticky add row; whey-protein fits above the bar at 390x664 and 360x640. Desktop: plinth equals the buy column, capped at 1.3x its width (container query). Related: 4 cards (2 on phone), fills from the catalog. Open: `colagenos-hidrolizados` long variant names push 3 of 4 chips under the bar on phone (content: shorten names); `docs/content-model.md` lacks `phoneText`; the plinth at 1024 is up to 84 px shorter than the buy column for whey (cap 150cqw restores). |
| 5.5c Contacto form balance, Nosotros intro photo | #54 | bcddf00 | Done after 1 review round (Required: the Nosotros photo shipped as the 330 KB original; now Astro `Image` with WebP 13/19/35 KB, `isImageMetadata` guard) and 1 re-check, no Required left. 3 checks green. Contacto form card stretches to the cards column at lg (1440: 462 -> 601 px; phone unchanged). Nosotros intro gets `goal-bienestar.jpg` (AI-generated, demo only) in the story slot; alt in Spanish. Open: replace the photo before launch (owner); harden `isImageMetadata` against null and NaN (optional); at 768 the text column is 352 px. |
| 5.7a One shared page container | #56 | 1ac7587 | Done, no Required (1 review, 3 checks green). User merged (add-to-cart row classes). `page-container` (1216 px, `px-4` below sm, `px-6` from sm) in `global.css`, used by header, footer and every page; `page-bleed` for the category chips and the phone sticky add bar; guard test `page-container.test.ts`. Reviewer built main beside the PR: edges identical on 8 page types at 12 widths, no overflow, Inicio rhythm and hero unchanged. Open (in 5.8a/5.8b): cart button 7 px beyond the container at 822 px; docs line says 1216 where content is 1168. Owner look: header/footer narrower (1280 to 1216), shop/product/contact/about wider (1152 to 1216). |
| 5.8b Wave 5 cleanup, infrastructure and docs | #57 | 0af5dbb | Done, no Required (1 review, 3 checks green). Inline head pre-hide (`js-reveal`, 2 s fail-safe timer) removes the first-paint flash; verified: JS off, script blocked, script throws, reduced motion, late script, anchors. `isImageMetadata` hardened; WhatsApp glyph guard test (SHA-256); trademark note; docs for `phoneText`, `cartLabel`, container, focus token, motion. Open (optional, a small follow-up): add an `@media print` rule so sections are not blank when printing before scrolling (pre-existing since the reveal system), and soften the "never hidden" wording; the 2 s timer starts at script run, so on a slow network the flag can expire before first paint (start it at first paint, or about 3 s); the `producto` hero h1 waits for the script if that variant is ever shipped. No CSP or `_headers` file exists. |
| 5.8a Wave 5 cleanup, UI | #58 | 38aebb4 | Done, no Required (1 review, 3 checks green). Combos option D (price rows aligned at the bottom, divider above; each card 4.8 px taller); distinct accessible names on the four linked Contacto cards; 44 px hit areas for "Ver todos los combos", the Social TikTok handle and the nav-drawer close; empty brand row `aria-hidden`; footer Tienda in two columns from 1024 (footer 653 -> 471 px high); cart edge 7 px overshoot at 822 closed. Open (optional): Combos divider is subtle (about 1.4:1; `border-ink/15` if wanted); Social "Seguir" buttons 40 px (Button size); Tienda list one column at 821-1023 with 4 wrapped links; Contacto address wraps at 1024-1199. |
| 5.9a Print rule and pre-hide timer | #59 | 8530717 | Done, no Required (1 review, 3 checks green). `@media print` shows every reveal target (verified on the built CSS by turning print into screen: 0 of 45 hidden; the print block comes after the reveal rules); cart and nav drawers hidden in print; fail-safe timer 3000 ms, defined once (`REVEAL_FLAG_TIMEOUT_MS`); wording "never hidden on screen, print always shows it". Open (optional): a test that pins the print block after the reveal rules; CSS animations with `both` fill can override print for about 0.6 s after load (only the `producto` hero packshots and the lifestyle zoom); the owner should do a real Save as PDF before shipping. |
| 6.4a One rule for the address: our map first | #60 | 370b229 | Done, no Required (1 review, 3 checks green). `CONTACT_MAP_ANCHOR` and `routes.contactMap()` in `routes.ts`; `<section id="mapa" class="scroll-mt-24">` (not a reveal target) lands 96 px under the viewport top at 1440 and 390; footer address and Dirección card link to it (same tab, distinct accessible name); "Cómo llegar" pill (map-pin icon, `storeMapUrl`, new tab) under the map; `mapEmbedUrl` `!1sen` to `!1ses` in both places (2 characters changed; Spanish UI not observable from outside the cross-origin frame). A tie test (footer, card and map share the anchor) fails on a wrong href, id or a reveal on the section. New: `Button` `external` prop; `src/astro-modules.d.ts` (needed by the tie test; props of `.astro` imports from `.ts` are untyped). Open (optional): `docs/content-model.md` needs the `map.directions` row; a new-tab hint for assistive technology on external links (site-wide); 3.4a needs a Spanish `uiHints` label for `map.directions`. |
| 6.1a Inicio phone hero fits the screen | #61 | 0d04d9d | Done, no Required (1 review, 3 checks green). `--hero-band` 270 to 200 px, tighter phone gaps, phone buttons `md` size (`md:` overrides keep `lg` from md up); chips not hidden. At 390x664 and 430x932 both buttons are above the fold (557-605, 613-661; hero 766 to 684 px); at 360x640 not met (WhatsApp ends 717), accepted by the owner ("if possible"). md+ identical to main; face bright and clear of copy. Open (optional): the `md` phone buttons copy `lg` through `md:` overrides (a comment names it). |
| 6.2a Producto: badge room, trust row, Ver más link | #62 | 8b02ac5 | Done, no Required (1 review, 3 checks green). Phone: photo stack 40 px lower so the badge clears the lids (gap +11.9 px at 390x664; main overlapped by 8.1 px); fold numbers for whey-protein identical to main. Trust row "Envío gratis +{threshold}" on one line at 1440, 1280, 1024 for all five products (badge and trust row stay separate keys). Related "Ver más" now beside the heading (`SectionHeading` `linkPlacement="beside"`, 44 px box, 83 px wide; related cards 36 px higher at 1440); the default placement has `self-start` (Combos "Ver todos los combos" text unmoved, box 179.6 px wide instead of the full row). Knock-on: the buy column is 20 px shorter at 1440 and 1024, plinths 20 px shorter. Open (optional): a small `SectionHeading` test for the two placements. |
| 6.3a Menus: no empty space, 44 px buttons | #63 | c793156 | Done, no Required (1 review, 3 checks green). User merged (cart drawer close). Phone nav drawer sized to its content (489 px high at 390x844, 390x664, 360x640, 320x568; Carrito y 380, WhatsApp y 440); the link list scrolls on very short screens with the buttons kept at the bottom; theme toggle (header and drawer) and the cart drawer close are a real 44 px box (pseudo-element hack removed); row heights unchanged. Open (optional, narrow): with a classic 15 px scrollbar at 822-831 px the cart overshoots the container by up to 9.4 px (main 5.4); `gap-4` instead of `gap-6` in that range would fix both. Nav drawer initial focus is the logo link (pre-existing). 320 px home scrolls sideways by 24 px from product cards (pre-existing). |
| 6.5a Combos cards fully clickable | #64 | 56fa2c6 | Done, no Required (1 review, 3 checks green). Owner findings checked on main first: the price rows were already aligned (option D, #58), "Ver todos los combos" was already 44 px, the Social handles are plain text (not links); only the Combos card target was valid. The title link now stretches over the card (`after:absolute after:inset-0`), the photo is no longer a link, "Pedir combo" is `z-10`: 2 tab stops per card (3 before), one ring per stop, layout identical to main. The Síguenos cards stay as they are (six tile links, buttons and the TikTok player). Open (optional): `alt=""` on the Combos and ProductCard photos (the title link beside them already names the product); "Pedir combo" is 40 px and the three buttons read the same (44 px hit area and an `aria-label` with the title); a small container test (photo not in an `<a>`, one `data-card-link` per card, button `z-10`). |
| 6.6a Footer columns + Contacto bottom space | #65 | b205ec4 | Done, no Required (1 review, 3 checks green). Footer Tienda columns now start on one line (1024/1200/1440; the multicol dropped the negative margin on column 2); links keep a 44 px target through a `::before` layer; footer 10 px shorter on desktop. Contacto map section `pb-6`: gap to footer 120 px at 1440 (was 192), 80 at 390, same as Nosotros; test pins it against AboutBrands. Open (optional): the first link of column 2 has a 22 px effective hit height (layer clipped at the column top); on viewports above ~1070 px `/contacto/#mapa` cannot reach 96 px from the top (page shorter), still fully visible. |
| 7.1a Mutation tests: cart-view, product-order, text | #66 | 75422b6 | Done, no Required (1 review, 3 checks green). Test-only plus one tiny source change: the emphasis, time-range and HTML-escape constants of `text.ts` moved inside their functions (module-level constants are built before Stryker activates a mutant, so they could not be killed). Mutation score on the branch (on-demand `mutation-branch` run): cart-view 68.1 to 95.8, product-order 74.6 to 95.5, text 39.7 to 98.3. Open (optional): the two exact-HTML `lineHtml` tests break on any class tweak (assert the contract plus one snapshot if it annoys); pin `animate` to `undefined` in the no-Web-Animations test; `escapeHtml` builds its Map per call (negligible). Note: the PR mutation job is a no-op while `mutation.level` is `off`; run `gh workflow run mutation-branch.yml -f ref=<branch> -f base=main` to measure. |
| 7.1b Tests: robots, sitemap, shopify-cart | #67 | 7a12e89 | Done, no Required (1 review, 3 checks green). Test-only, no source change. Endpoint tests live in `src/lib/seo/` (a test under `src/pages` would become a route): exact status, Content-Type and body of `robots.txt` and `sitemap.xml`, the site-unset error, a rejected catalog rejects the whole `GET`. `shopify-cart.ts` mutation 80 to 100 (30/30, on-demand run); the two page files were hand-mutated (8/8 and 10/10 killed) because the on-demand job did not pick them up. Open (optional): `GET` is cast through `unknown` to fake the context (a comment says so); the sitemap test pins the page order. |
| 8.1a Docs fixes (docs/, README, AGENTS) | #68 | 3078244 | Done after 1 Required (the new-check step pointed at a merge checklist that does not exist; now points at the section 2 table; fixed by the Lead, docs-only, 3 checks green on the final head). From a read-only docs audit (28 verified discrepancies): content-model URLs and the `map.directions` row, theming dark-logo rule plus a Layout and motion section, quality-tooling and testing scopes, ci-pipeline merge rule, docs index, historical banners on BUILD-BRIEF and template-README, README env and Cloudflare lines, AGENTS e2e row. The `internal/` fixes went straight to main (66e6f20). Open (owner): `.env.example` lines 2-3 (old path, wrong default), the real client number in `docs/handoff/page-spec.md:11` and `catalog/products.json:5516`, `internal/Roles/Reviewer.md:31` (still says the user merges every PR). Open (optional): the stale `_comment` in `stryker.config.json` about mirrored exclusions; 3 broken template screenshot links. |
| 9.1b Search settings, icon, docs | #71 | bbbfb07 | Done, no Required (1 review, 3 checks green). `search.yaml` settings group (14 keys, popular = proteína, creatina, colágeno, vitaminas, omega, magnesio), `searchSchema` (popular 0 to 8 non-empty), `search` icon (two outline paths), content-model Search section, README group list. Open (optional): unknown placeholders are not validated in any settings group; the YAML test uses `@ts-expect-error` for js-yaml. |
| 9.1a Search core (lib + index endpoint) | #72 | 7c53892 | Done, no Required (1 review, 3 checks green). `src/lib/catalog/search.ts` (normalize, prefix-AND matching, 5 tiers, min 2 chars, max 6), `src/pages/search-index.json.ts` (108 entries, 27 KB raw / 5 KB gz, 112 px WebP thumbs), `routes.searchIndex()`, `shopSearch(q)`, `SEARCH_PARAM`. Mutation (on-demand run): search.ts 97.4, routes.ts 93.5, endpoint 100. Reviewer ran real queries against the built index; panel and card matching agree on 9 queries. Open (optional): `isSearchQuery('a b')` is true (counts total characters); the endpoint test pins 108 entries (churns when the catalog grows); no fuzzy matching (`wey` finds nothing, by design). |
| 8.2a Producto 390 tweaks + trust copy | #70 | ba67bde | Done after 1 Required (the new wording wrapped to 2 lines at 1000 to 1100 px; fixed by tightening the trust row from 1000 px: 3-column grid, 8 px minimum gap; owner's wording kept, the fallback "{threshold}+ envío gratis" was not needed). 3 checks green. At 390 the product photo is 15% larger (plinth 172.6 to 199.2 px, photo 120.8 to 139.4 high), price 30 to 28.5 px, content 26.6 px lower; "Envío gratis en {threshold}+" on Producto only. 768 and 1440 identical to main; 1000 px column 20 px shorter. Open (accepted trade-off): at 360x640 the first benefit of whey sits mostly under the sticky bar. |
| 9.4a Free-shipping badge from price | #75 | b50f1f8 | Done, no Required (1 review, 3 checks green). `cardBadges(product, threshold)` uses `shippingStatus` (same whole-cent comparison as the cart): the badge shows when one unit (the lowest price for a "Desde" price) reaches `freeShippingThreshold`. 11 products today: Peptonas, Combo Adelgazante, Combo Chupapanza con Bloom, Combo Atributos 2, Mass Gainer, Combo Adelgazante y Drenaje Linfático, Combo Glúteos, Combo Glúteos con Obsequio, Proteína Vegana, Whey Fem, Whey Protein. The hand-set `freeShipping` field is gone (schema, types, mapping, importer, 108 product files, the handoff `products.json` copy: the owner kept that edit). Mutation (on-demand): card.ts 98.6. **Content effect:** five products lose the badge they had by hand (the two creatinas at $23, Combo Atributos, Combo Chupapanza and Combo Drenaje Linfático at $25); a lower threshold would bring them back. Open (optional): a threshold of 0 would badge every card (as the cart treats every order as free); `src/lib/commerce/schema.ts` is at 47% mutation (pre-existing Zod file, not caused by this task). |
| 9.3a Tienda search field | #73 | eb266a4 | Done, no Required (1 review plus a follow-up, 3 checks green). Search field on /tienda/, category pages and combos: filters the listing in place with `searchText`/`matchesSearchText` (same function as the panel), `?q=` with `?orden=`, pager and count on the filtered set, empty state, clear buttons; the field is hidden until JS runs (like the sort). Copy in collection.yaml (searchLabel, searchPlaceholder, queryCount one/many, emptySearch, clearSearchLabel). Mutation: ui/listing.ts 100 (after added tests; was 80.3), catalog/listing.ts 98.6. +56 px at 390 (own row), 1440 identical; +1.6 KB gzip of card search text. Open (optional): the listing shows catalog order while the panel sorts by relevance; `?q=` stays in the URL for non-searchable input. |
| 9.2a Header search icon + panel | #74 | 7dd83bc | Done, no Required (1 review plus a follow-up, 3 checks green). Search icon (44x44) at every width, `SearchPanel.astro` and `search-panel.ts`: non-modal disclosure, ARIA combobox/listbox, arrows wrap, Enter, Esc clears then closes, live region, popular and category chips (also under no-results and failed-index messages), up to 6 rows, "Ver todos los resultados (n)" to /tienda/?q=; index fetched once, retried after a failure; rows built with textContent. `searchEntries` got an optional limit. Header gaps narrowed from 821 to 1023 px so the row fits (cart edge still equals the container edge; from 1024 identical to main). Mutation: search-panel.ts 92.8, search.ts 97.4. Open (optional): nav links and WhatsApp are 40 px high (as on main). |
| 4.4a CMS smoke run | none | none | Build passes; products (108), categories (13), pages (6) list and open; a nested union array inside a `pages` branch is supported (typed add buttons, validation, save), so 4.2a uses the `sections` list, not the fallback. A page heading edit shows in the live preview. Not verified: product price in preview, variant chips. Needs `reload`: `/tienda/`, `/tienda/[categoria]`, `/` (TikTok), every page via the cart drawer. Site-side tasks: "njX Shop" title leftover, raw-key form labels (`uiHints`), two price fields per product, `cart.ts` import warning. CMS-side lines for the user: `site:deps` treats `~x.y.z` as a path; separate-tab renders show no drafts; "Save is blocked" stays after a revert until reload; overlay warning from an Astro CSS helper. Left uncommitted in AnangkeCMS: `preview-render-server/sites/biofitpro.config.ts`. Full report: the builder's scratchpad `4.4a-result.md`. |

Worktrees of merged tasks are removed except the 1.5a leftover folder (Windows "Permission denied" on delete; unregistered from git).

## 6c. Content list for the user (D13)

Content questions do not block merges and are not builder tasks. The Lead adds each one here and hands the list to the user at 3.3a; the user answers them or swaps the content later in the CMS.

| Item | Source | Note |
| --- | --- | --- |
| "Pfizer" among the Nosotros brand chips | 2.7a | keep or hide |
| "Contenido neto" label; brand spelling tie-break | 1.7a | 1.7a's structural items moved to 4.3a; these stay here |
| The AI-generated hero photo | 2.1a | replace before a commercial launch |
| The second phone number visible in `insta-1`, `insta-5`, `insta-6` | 2.2a | decided 2026-12-17: the user leaves it as is (owner's public posts); an image, not a link: the order flow never dials it |
| Old example numbers in `docs/handoff/page-spec.md`, `docs/template-README.md` | handoff | docs only |
| Offers form placeholder `09XXXXXXXX` beside the country-code hint | 2.2a | wording |
| Product title not italic; no cart icon on "Agregar al carrito"; no thumbnails or size chips (one photo, no size data) | 2.4a | look vs PNG; data-limited |
| Cart line shows no size ("Chocolate · 4 lb"); no check after "¡Genial!"; no header divider; thumbnails cropped | 2.5a | look vs PNG |
| Branded 1200×630 share image (today the hero photo) | 3.1a | replace before launch |
| Two products titled "Combo Chupapanza" | 3.1a | catalog data |
| Page titles mix "—" and "\|" separators | 3.3a | wording |
| Footer "Medios de pago" and "Envíos" both link to `#preguntas`; "Ver bienestar" links to all of `/tienda/` | 3.3a | link targets |
| "Envío gratis desde $30" wraps to 2 lines on Producto at 1440 | 3.3a | wording or layout |

## 7. Close checklist

- [ ] Every task has a Result.
- [ ] The done-when list of section 1 holds.
- [ ] Carried items are moved to SYSTEM-DESIGN's backlog.
