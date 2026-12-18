# Phase 1 design: the storefront

Written 2026-12-16 by the Architect. It sets the contracts that let tasks run in parallel without touching the same files: the data shapes, the module map, the page and component split, the order message. The why of each choice is in `SYSTEM-DESIGN.md` (decisions D2 to D10); the steps are in `internal/Workplans/WORKPLAN-PHASE-1.md`. Inputs: `docs/BUILD-BRIEF.md`, `docs/handoff/page-spec.md`, the PNG exports, `docs/handoff/catalog/*`.

**Status:** contracts as first drawn, in force for the structure; field names and some defaults in section 2 have since changed (`hero.variant`, `featuredProduct` as a plain handle, `map.*`, `resultCount` with `{shown}` and `{total}`, `withCatalog()` in `sections.ts`, no `WhatsAppLink` component). `docs/content-model.md` and the Zod schemas win. Amended 2026-12-17 after the Lead's wave 1 gap review (task split 1.3a/1.5a/1.5b, new 1.4b, 2.8a, 2.9a; `routes.ts` to 1.6a).

## 1. Gaps found in the code on `main` (`1dca226`)

| # | Gap | Where | Fixed by |
|---|---|---|---|
| G1 | The catalog schema lacks the design's fields (brand, size, servings, benefits, includes, isCombo, promo, featured), plus `freeShipping` (5 products carry the "Envío gratis" badge) and the kind of variant (flavor or other). | `src/lib/commerce/schema.ts`, `types.ts` | 1.1a |
| G2 | `sku.json` has prefix `NJX`; the catalog uses `BFP`. The import fails the SKU check until it changes. | `src/data/settings/sku.json` | 1.2a |
| G3 | The layout's client script imports `whatsapp.json` and `cart.json` directly, against the `data-*` convention. | `src/layouts/Layout.astro` lines ~305-315 | modules in 1.3a; the `data-*` switch in 1.5b (D4) |
| G4 | `Layout.astro` is 670 lines: header, footer, two drawers, a modal and all client scripts. Every page task would touch it. | `src/layouts/Layout.astro` | 1.5a (split), 1.5b (removals, settings) |
| G5 | `src/lib/pages/schema.ts` is one 345-line file with every page's schema. Parallel page tasks would conflict. | `src/lib/pages/schema.ts` | 1.6a (one module per page) |
| G6 | Demo pages and copy to remove: account, favorites, privacy, terms, faq, search, thanks modal, `favorites.ts`. The theme toggle stays (D12). | `src/pages`, `src/data/components`, `src/lib/favorites.ts` | 1.5b (shell parts, `favorites.ts`), 1.6a (pages) |
| G7 | No site settings module and no schema for settings JSON. | new `src/lib/settings/` | 1.3a |
| G8 | Cart storage key is `njx-store-cart`; `astro.config.mjs` `site` points at the template's domain. | `src/lib/cart.ts`, `astro.config.mjs` | 1.5b, 3.1a |
| G9 | Footer "Ayuda" links in the design (Preguntas frecuentes, Medios de pago, Envíos) have no page. | design | anchors on Inicio's FAQ: `/#preguntas` (1.5a) |

## 2. Data contracts

### 2.1 Catalog (`src/lib/commerce/schema.ts`, `types.ts`) — task 1.1a

Added to the **product** schema, all optional or defaulted (D2), each with `.describe()`; added to `Product` as optional properties and mapped in `content.ts` `toProduct`. `shopify.ts` sets none of them.

| Key | Zod | Meaning | Etiqueta (ES) |
|---|---|---|---|
| `brand` | `string().optional()` | Brand on the card and product page ("Monverd"). | Marca |
| `size` | `string().optional()` | Net content as printed: "4 lb", "120 softgels". | Contenido |
| `servings` | `number().int().positive().optional()` | Servings per package. | Porciones |
| `benefits` | `array(string()).default([])` | Check list on the product page. | Beneficios |
| `includes` | `array(string()).default([])` | Items of a combo, in order. | Incluye (combos) |
| `isCombo` | `boolean().default(false)` | Combo badge, Combos page, "Arma tu combo". | Es combo |
| `promo` | `string().optional()` | Offer label shown as the orange pill, e.g. "3 x $50.00". | Promoción |
| `featured` | `boolean().default(false)` | Shown in Inicio's "Destacados". | Destacado |
| `freeShipping` | `boolean().default(false)` | "Envío gratis" badge on the card, whatever the cart total. | Envío gratis |
| `variantKind` | `enum(['flavor','option']).default('flavor')` | What the variants are: flavors ("Sabor", "3 sabores") or other options ("Presentación", "4 opciones"). | Tipo de variantes |

Added to the **category** schema:

| Key | Zod | Meaning | Etiqueta (ES) |
|---|---|---|---|
| `accent` | `enum(['default','kids','fem','masc']).default('default')` | Accent colors of the tile and chip (design system). | Color de acento |
| `icon` | `enum(ICON_NAMES).default('leaf')` | Icon of the tile on Inicio. `ICON_NAMES` is a plain list in `src/lib/commerce/icons.ts` (so the schema stays in `lib`); the SVGs live in `src/components/icons/`. | Ícono |

The `Collection` type gains `accent`, `icon`, `order`. Product counts are computed at build (`listProducts({collection})`), never stored.

### 2.2 Import mapping (`scripts/import-biofitpro-catalog.mjs`) — task 1.2a

The brief section 5 mapping holds. Additions and precise rules:

- `flavors[]` non-empty → `variantKind: flavor`, one variant per flavor; `variants[]` non-empty → `variantKind: option`. (No product has both; the script fails if one does.) Variant `id` = variant SKU lowercased (stable, unique). Variant `title` = the name; its SKU = the matching `variantSkus[].sku` by name (fail when missing).
- No flavors and no variants → one variant `{ id: <sku lowercased>, sku: <product sku>, title: 'Default' }`.
- `brand: null` → field omitted. Brand "Mönverd" → "Monverd" (the script normalizes; a test checks no `ö` in output).
- `promo`, `freeShipping`, `size`, `servings`, `benefits`, `includes`, `isCombo` map straight across; nulls are omitted.
- `extraCopy` (10 products, e.g. "Escoge adelgazante verde, dorado o blanco en el mismo valor") becomes the first paragraph of the Markdown body. No body otherwise.
- `notes`, `confidence`, `reviewFields`, `photo.quality`/`photo.note` → appended to `reviewNote` (internal) only when there is something to flag: `reviewFields` non-empty or quality ≠ ok. Keep the existing `reviewNote` first.
- `photo.quality` `poor` or `check`: nothing on the site marks it (no tag: tags are public filters). Producto renders the main image at `min(intrinsic width, 560px)`, which keeps the small poor crops near card size without a flag.
- `featured: true` for the 8 products of `inicio-desktop.html` "Destacados": Whey Protein, Creatina Monohidratada, Omega 3, Gomitas de Vinagre de Manzana, Combo Glúteos + Obsequio, Mass Gainer, Colágeno Cápsulas, Ashwagandha KSM-66 (resolve handles from `products.json`; fail if a title does not match exactly one product). Not "Gomitas de L-Arginina".
- `order` = position in `products.json` (catalog order), so "Más pedidos" sort has a stable default.
- Categories: 13 YAML files from `products.json` `categories[]` with `title`, `order`, `skuCode` (table in `sku-scheme.md`), `accent` (`vitaminas-para-ninos` kids, `cuidado-femenino` fem, `potencia-masculina` masc, others default), `icon` (a fixed map in the script).
- The script deletes the demo products and categories, never touches files it did not write otherwise, and is idempotent (second run: no diff). It reads paths from arguments with defaults (`docs/handoff/catalog/products.json`, `<P>/handoff/catalog/images/`), because the images are outside the repo.
- Write it as `scripts/import-biofitpro-catalog.ts` (Node 26 runs TypeScript; the brief said `.mjs`), with `scripts/import-biofitpro-catalog.test.ts`: the Vitest `scripts` project already runs `scripts/**/*.test.ts`, and `typecheck:scripts` checks it. Export the pure mapping (`mapProduct`, `mapCategory`) and keep file I/O in a `main()` run only when the file is executed. npm script: `import:catalog`.

### 2.3 Settings (`src/data/settings/store.json`, `src/lib/settings/`) — task 1.3a

`store.json` (D5), validated by a Zod schema in `src/lib/settings/schema.ts`; `src/lib/settings/index.ts` exports `settings` (typed, parsed once), `whatsapp` (the parsed `whatsapp.json`) and `whatsappForBrowser()` (see 2.4).

```jsonc
{
  "city": "Quito, Ecuador",
  "address": "Sector San Carlos, Flavio Alfaro y Pedro de Alvarado, esquina",
  "hours": "Lunes a viernes, 9:00 a 17:00",
  "tiktok":    { "handle": "@biofitpro.ec", "url": "https://www.tiktok.com/@biofitpro.ec" },
  "instagram": { "handle": "@biofitproec", "url": "https://www.instagram.com/biofitproec/" },
  "linktree": "https://linktr.ee/biofitproec",
  "freeShippingThreshold": 30,
  "cardSurchargePct": 6,
  "healthDisclaimer": "Estos productos no son medicamentos ni reemplazan una alimentación equilibrada. Consulta a tu médico.",
  "mapEmbedUrl": "<src of the iframe in docs/handoff/export/Map Embeding.txt>"
}
```

`whatsapp.json` (Spanish values; keys unchanged plus four). It gets a Zod schema in `src/lib/settings/schema.ts` too (D11):

| Key | Value |
|---|---|
| `phone` | `593986424406`: the test number, the only number in the repo (D11). Digits only, 8 to 15, country code first. Spanish label "Número de WhatsApp (solo dígitos, con código de país)". The page text ("0986424406") is formatted from it by `formatPhoneDisplay`. |
| `header` | `¡Hola BioFitPro! Quiero hacer este pedido:` |
| `lineTemplate` | `• {qty} × {title} ({variant}) — SKU {sku} — {lineTotal}` |
| `lineTemplateNoVariant` | `• {qty} × {title} — SKU {sku} — {lineTotal}` |
| `totalTemplate` | `Total: {total}` |
| `shippingFreeNote` (new) | `Envío: gratis (compra desde {threshold})` |
| `shippingPendingNote` (new) | `Envío: se confirma por WhatsApp` |
| `contactTemplate` (new) | `¡Hola BioFitPro! Soy {name} ({phone}). {message}` |
| `offersTemplate` (new) | `¡Hola BioFitPro! Quiero recibir ofertas y combos en este número: {phone}` |
| `footer` | `¡Gracias!` |
| `missingPhoneMessage` | Spanish |

### 2.4 WhatsApp modules — tasks 1.3a (modules), 1.5b (layout wiring), 2.5a (cart UI) (D11)

```text
src/lib/checkout/shipping.ts          shippingStatus(subtotal, threshold)
   -> { free: boolean, remaining: number, progress: 0..1 }
src/lib/checkout/whatsapp.ts          (existing, extended)
   whatsappOrderMessage(lines, settings, shipping?)  adds the shipping line before the total
   whatsappTextUrl(phone, text)                      the one wa.me builder: every link uses it
   formatPhoneDisplay(phone)                         '593986424406' -> '0986424406' (Ecuador:
                                                     593 + 9 digits -> 0 + 9 digits; else +digits)
   whatsappCheckoutUrl(lines, settings, shipping?)   unchanged signature + optional shipping
src/lib/settings/index.ts             whatsappForBrowser(): the parsed WhatsAppSettings the cart
                                      script needs; the layout writes it as JSON into
                                      <body data-whatsapp='…'>; scripts parse it (D4).
```

`commerce/index.ts` `checkoutUrl` uses the parsed settings from `src/lib/settings` instead of importing the JSON. Displayed phone text may be a `tel:` or `wa.me` link anywhere (D11). The "Mönverd" check lives in 1.2a (a scan of `src/`).

Message tests (2.5a): 1 line, 30 lines, accents and `&`, `#`, `+`, emoji in titles, no-variant lines, URL length (warn, do not fail, above ~2,000 characters: WhatsApp accepts long links, but log the length in a test name so we see it), the free and pending shipping notes at exactly $30.

### 2.5 Page copy (`src/lib/pages/`) — task 1.6a, then each page task (`home`: 2.8a)

`schema.ts` keeps the union and shared shapes (`text`, `link`, `meta`, `image`) in `src/lib/pages/shared.ts`. One module per page in `src/lib/pages/schemas/<page>.ts` exporting `(image) => z.object(...)`, each with its own `*.test.ts`. Pages after 1.6a: `home`, `collection`, `product`, `about`, `contacts`, `not-found`. Removed: `account`, `favorites`, `privacy`, `terms`, `faq` (YAML, schema, `.astro`). 1.6a leaves each remaining page's fields as they are; each wave-2 task reshapes only its own module, YAML and section of `docs/content-model.md`.

Target fields per page follow `page-spec.md`. Points the page-spec leaves open:

- **home:** `heroVariant: 'lifestyle' | 'producto'` default `lifestyle` (D10). `hero.featuredProduct` = product handle (`reference('products')`). `categories.handles` = list of 8 category references. `goals[3].image` = `image()`, `goals[].link`. `faq.items[3]` = {question, answer} (moved from the removed FAQ page; anchor id `preguntas`). `social.instagram.posts[6]` = {image, alt, href} (D6). `offers` labels. Combos section takes products with `isCombo`, first 3 by `order`.
- **collection:** `allLabel` ("Todos"), `combosLabel` ("Combos"), `combosTitle`, `combosDescription`, `sortOptions` (values `popular`, `price-asc`, `price-desc`), `resultCount` ("{n} productos"), `loadMoreLabel`, `emptyCollection`, `freeShippingBadge` ("Envío gratis desde {threshold}").
- **product:** `flavorLegend` ("Sabor"), `optionLegend` ("Presentación"), `includesTitle`, `benefitsTitle`, `quantityLabel`, `addToCart`, `orderWhatsapp`, `assurance[3]` {icon, text}, `relatedTitle`, `relatedLinkLabel`. Accordion removed unless the PNG shows it.
- **about:** `story` {eyebrow, headline, paragraphs[2], buttons[2], image optional (D10: empty, slot hidden)}, `values[4]` {icon, title, text}, `brandsTitle`. Brand chips = distinct `product.brand`, sorted.
- **contacts:** title block, `cards` labels and helper texts (values come from settings), `form` labels, `mapTitle`, `mapFallback`.

### 2.6 Routes (`src/lib/routes.ts`) — task 1.6a (D7)

`routes.home()`, `routes.shop()`, `routes.category(handle)`, `routes.combos()`, `routes.product(handle)`, `routes.about()`, `routes.contact()`, `routes.faq()` (`/#preguntas`). Trailing slashes on. 1.6a moves `src/pages` to match: `tienda/index.astro`, `tienda/[categoria].astro` (combos included via `getStaticPaths`), `producto/[handle].astro`, `nosotros.astro`, `contacto.astro`.

### 2.7 Listing logic (`src/lib/catalog/listing.ts`) — task 2.3a (D8)

Pure, browser-safe: `sortProducts(items, 'popular'|'price-asc'|'price-desc')` (popular = `order`, then title; stable), `visibleCount(page, perPage=12, total)`. The page renders every card with `data-order`, `data-price`; the script reorders DOM nodes and toggles `hidden`. URL keeps `?orden=` so a shared link keeps the sort.

### 2.8 Settings collection (`src/content/settings/`, `src/lib/settings/`) — task 4.1a (D14)

Replaces where 2.3 put the files; the fields and values of 2.3 stay.

```text
src/content.config.ts      settings: glob('*.{yaml,yml}', base './src/content/settings'),
                           schema settingsSchema = z.discriminatedUnion('kind', [...])
src/content/settings/      store.yaml  whatsapp.yaml  site.yaml  announcement.yaml  header.yaml
                           footer.yaml  nav-drawer.yaml  cart.yaml  product-card.yaml
                           (each: kind: <file name>, then today's JSON fields)
src/lib/settings/schema.ts one branch per kind (store and whatsapp exist; the shell branches are
                           new, every field with .describe())
src/lib/settings/index.ts  getSettings<K>(kind: K): Promise<Settings<K>>   getEntry per call, no cache
                           getStore(), getWhatsApp()                       shorthands
                           whatsappForBrowser(whatsapp, store)             pure, for data-whatsapp
src/lib/site/links.ts      navLinks(header), footerHelpLinks(footer)       pure, replace src/constants
src/data/settings/sku.json unchanged (build-time; CMS buildTimeFields)
```

A missing or wrongly kinded file fails the build with the file name (as `getPage` does). Client scripts keep reading `data-*` (D4); the layout fills them from the readers.

### 2.9 Inicio sections (`src/lib/pages/schemas/home.ts`, `src/components/sections/`) — task 4.2a (D15)

```yaml
template: home
meta: { title: …, description: … }
sections:
  - type: hero
    variant: lifestyle          # or producto (2.9a)
    eyebrow: …                  # today's hero fields
  - type: categories
    anchor: categorias          # optional; faq uses preguntas (routes.faq())
    hidden: false               # default false
    …
```

- Branches: `hero`, `categories`, `featured`, `howToOrder`, `goals`, `combos`, `faq`, `offers`, `social`, each with today's fields plus `hidden` and `anchor`. Field ranges per D16 come in 4.3a.
- `src/lib/pages/sections.ts`: `sectionData(section, catalog)` returns what a section needs from the catalog (tiles, featured, combos, hero product); pure and tested.
- `src/components/sections/SectionList.astro`: `{ hero: Hero, categories: CategoryTiles, … }` typed as `Record<Section['type'], Component>`, so a branch without a component fails `astro check`. It skips `hidden` sections and puts `anchor` as the section's `id`.
- `src/pages/index.astro`: Layout + `<SectionList sections={home.sections} />`.

## 3. Component map — tasks 1.4a, 1.4b (card), 1.5a, 1.5b, then pages

```text
src/components/
  icons/            Icon.astro (name -> inline SVG), the category and UI icon set
  ui/               Button (primary|secondary|ghost|whatsapp|inverse, as <a> or <button>),
                    Badge (combo|oferta|envio|nuevo), Price, SectionHeading (eyebrow, title
                    with one emphasized word via *word*, lead, link), Input, BenefitList,
                    CategoryChip, QuantityStepper
  ProductCard.astro (rework: photo or jar placeholder, badges, brand, title, meta, price, add)
  site/             AnnouncementBar, Header, NavDrawer, Footer, CartDrawer, WhatsAppLink
                    (a wa.me link from whatsappTextUrl and the settings number: D11),
                    ThemeToggle (subtle icon, in Header and NavDrawer: D12)
  home/ shop/ product/ contact/ about/   section components of each page (page tasks)
src/lib/ui/         browser scripts as testable modules: theme.ts (read, apply, save the theme;
                    the no-flash inline script stays tiny and mirrors it), drawer.ts (open/close, focus trap,
                    Esc), cart-view.ts (render lines from cart state into the drawer),
                    reveal.ts (motion, wave 3)
```

Each `.astro` script stays a thin call into `src/lib/ui/*` so logic is unit-tested under happy-dom (testing.md section 7). The emphasized-word rule (`*word*` → `<em>`) is one function in `src/lib/text.ts`.

## 4. Who owns which files in phase 1

| Files | Owner task(s) | Notes |
|---|---|---|
| `package.json`, lockfile, `astro.config.mjs`, `tooling/**`, workflows | 1.0a, 3.1a only | serialize |
| `src/lib/commerce/schema.ts`, `types.ts`, `content.ts`, `shopify.ts` | 1.1a | later tasks read only |
| `src/content/products|categories/**`, `src/assets/products/**`, `sku.json`, import script | 1.2a | |
| `src/lib/settings/**`, `src/lib/checkout/**`, `src/data/settings/*.json`, `commerce/index.ts` | 1.3a; 2.5a extends checkout | |
| `src/styles/global.css`, `public/fonts/**`, `src/components/ui/**`, `icons/**` | 1.4a; 3.2a adds motion | |
| `src/components/ProductCard.astro`, its meta-text helper and test | 1.4b | after 1.1a and 1.4a |
| `src/layouts/Layout.astro`, `src/components/site/**`, `src/data/components/**`, `src/lib/ui/drawer.ts` | 1.5a (split; cart drawer moved unchanged), then 1.5b (settings `data-*`, removals, theme toggle kept and restyled, link test); 2.5a owns `CartDrawer.astro` + `cart-view.ts` | serial |
| `src/lib/cart.ts` | 1.5b (storage key `biofitpro-cart`) | |
| `src/lib/pages/schema.ts`, `shared.ts`, `index.ts`, `src/lib/routes.ts`, `src/pages/**` moves and removals | 1.6a | no dependency; the `dist/` link check is 1.5b's |
| `src/lib/pages/schemas/home.ts`, `src/content/pages/home.yaml`, home section of `docs/content-model.md` | 2.8a | 2.1a, 2.2a, 2.9a read only |
| `src/components/home/**`, `src/pages/index.astro` | 2.1a, then 2.2a; 2.9a adds the `producto` hero | one section component per section; each task adds its own lines to `index.astro` |
| `src/lib/pages/schemas/<page>.ts`, `src/content/pages/<page>.yaml`, `src/pages/<route>`, `src/components/<page>/**` (other pages) | the page's task | one page per task |
| `docs/content-model.md` | every schema task, own section only | rebase before push |
| `docs/decisions.md` | the task that implements the decision | |
