# BioFitPro EC: system design

The authority on what we build and why, across phases. A phase design or work plan that disagrees with this file is fixed, or this file gets a new decision (ask the user first).

**Status:** draft, written 2026-12-16 by the Architect from `docs/BUILD-BRIEF.md` (the brief) and the code on `main` (`1dca226`). Update this line when the user approves it.

## 1. What it is, in one paragraph

A static online store for BioFitPro EC (sports nutrition and supplements, Quito). 108 products in 13 categories, Spanish only, prices in USD. A customer browses, fills a cart and sends the order as one prefilled WhatsApp message; there is no payment gateway and no account. Every text, product and setting is a file in the repo, editable in AnangkeCMS; a CMS publish is a commit to `main`, and Cloudflare Pages rebuilds the site. It is a high-end demo for a prospective client: polish and a working order flow come before completeness. Live on Dec 18, hard limit Dec 23.

## 2. Users and their main tasks

| User | Main tasks |
|---|---|
| Shopper (mobile first) | Find a product by category, goal or combo; pick flavor and quantity; send the order by WhatsApp; find contact details, hours and the map. |
| Store owner (via CMS) | Edit prices, products, combos, featured products, page copy and settings; preview; publish. |
| Store staff (WhatsApp) | Receive one readable message per order: lines with SKU, quantity, line total, total, shipping note. |

## 3. Scope: in, out, later

- **In:** Inicio (two hero variants), Tienda / Categoría / Combos, Producto, cart drawer, Contacto, Nosotros, 404. Catalog import from `products.json`. Global settings. WhatsApp order (cart, single product, combo, contact form, offers sign-up). SEO basics. CSS motion. CMS hookup. Cloudflare deploy.
- **Also in:** dark mode as a demo (D12): light by default, a subtle toggle, readable and consistent, not pixel-matched.
- **Out:** payments, accounts, favorites, search, legal pages (privacy, terms), FAQ page, English, stock tracking.
- **Later (backlog, section 10):** Shopify or local payment button behind the same checkout interface, real Instagram post links, extra product photos, `docs/future-improvements.md` of the project folder.

## 4. How it works

```text
  docs/handoff/catalog/products.json
        │  scripts/import-biofitpro-catalog.mjs  (one-off, re-runnable)
        ▼
  src/content/products/*.md ──┐        src/data/settings/*.json ──┐
  src/content/categories/*.yaml├─ Zod ─┐ (store, whatsapp, sku)     │ Zod (src/lib/settings)
  src/content/pages/*.yaml ────┘       │                            │
                                       ▼                            ▼
                     src/lib/commerce (Product, Collection)   src/lib/settings (Settings)
                                       │                            │
                                       └──────► .astro pages, layout, components ◄──┘
                                                 (build time, static HTML)
                                                        │  data-* attributes
                                                        ▼
                     browser scripts: src/lib/cart.ts (nanostores, localStorage),
                     src/lib/checkout/* (message, shipping), src/lib/catalog/listing.ts
                                                        │
                                                        ▼
                                  https://wa.me/<number>?text=<order>
```

1. **Catalog.** The import script turns `products.json` into one Markdown file per product and one YAML file per category, and copies the product photos. After the import the files are the source; the CMS edits them. The SKU check runs on every build.
2. **Build.** Astro reads the collections through the commerce provider (`src/lib/commerce`) and the settings through `src/lib/settings`. Everything renders to static HTML. Images go through Astro's image pipeline.
3. **Browser.** Small vanilla scripts handle the cart (nanostores persisted to `localStorage`), the drawer, filters, sort and "load more", flavor chips, and WhatsApp links. Scripts get settings from `data-*` attributes that the build writes; they never import settings JSON (D4). A small inline script applies the saved theme before first paint (D12).
4. **Order.** The checkout adapter (`CHECKOUT_PROVIDER=whatsapp`) builds one message and opens `wa.me`. The number is the one `phone` in `src/data/settings/whatsapp.json`, the only number in the repo; today it is the test number (D11).
5. **Publish.** CMS publish → commit on `main` → Cloudflare Pages build → live. Switching the live store to the client's number is a CMS edit of `phone`.

## 5. Stack and why

| Choice | Reason | Alternatives considered |
|---|---|---|
| Astro 7, static output, no UI framework | The template is Astro; a catalog of 108 items is static; best Lighthouse for least code. | React islands (heavier, not needed). |
| Tailwind v4 with the BioFitPro theme tokens | The design system ships as a Tailwind `@theme` file. | Hand-written CSS (`bf-*` classes of the export, reference only). |
| Content collections + Zod | Typed content, build fails on bad data, the CMS reads the same schema. | A JSON catalog (no CMS forms, no checks). |
| nanostores + `localStorage` for the cart | Already in the template, tiny, framework-free. | Cookies, a server cart (needs a backend). |
| WhatsApp checkout adapter | The client takes orders on WhatsApp today; no gateway contract yet. | Shopify checkout (kept switchable). |
| Cloudflare Pages | Free, git-connected, fast in Ecuador. | Netlify, Vercel. |

## 6. Boundaries

These become dependency-cruiser rules (Foundation, stage 2; workplan task 1.0a).

1. **Layers.** `src/pages` → `src/layouts`, `src/components` → `src/lib`. `src/lib` imports nothing from `src/components`, `src/layouts` or `src/pages`. `src/components` does not import `src/pages`.
2. **Browser-safe modules.** `src/lib/cart.ts`, `src/lib/checkout/**`, `src/lib/catalog/**`, `src/lib/text.ts` and `src/lib/ui/**` run in the browser. They must not import `astro:*`, `src/data/**`, `src/lib/settings/**` or `src/lib/commerce/{index,content,shopify-loader,sku-check-loader}.ts`. They may import types from `src/lib/commerce/types.ts`.
3. **Settings access.** Only `src/lib/settings/**`, `src/lib/commerce/index.ts` and `src/content.config.ts` import `src/data/settings/**`. Pages and components read settings through `src/lib/settings`. (One place parses and validates settings; client bundles carry only what a script needs.)
4. **Routes.** Internal links are built by `src/lib/routes.ts`; no hard-coded `/tienda/...` strings in components (a grep check in review, not a rule).
5. **Secrets.** None in the repo. `COMMERCE_PROVIDER`, `CHECKOUT_PROVIDER`, `SITE_URL` are build env vars. The Shopify token, if ever used, is a public storefront token in env.
6. **Internal fields.** `reviewNote`, `catalogPage` never leave `src/lib/commerce/content.ts` (already true; a test keeps it).

## 7. Quality bar

- `npm run check` green; a `*.test.ts` next to every `.ts` under `src/` (coverage 100 % lines today; keep it). Mutation level `off`; a run on request when a module is subtle (`gh workflow run mutation-branch.yml -f ref=<branch>`).
- Browsers: last 2 versions of Chrome, Safari (iOS 17+), Firefox, Edge. Widths 360 to 1920; design artboards 390 and 1440.
- Lighthouse mobile performance ≥ 85 on Inicio and Producto; CLS < 0.05 (every image has width and height); LCP image eager with `fetchpriority="high"`, everything else lazy.
- Accessibility: WCAG 2.2 AA contrast (the tokens meet it), visible focus per the design system, keyboard paths for drawer, menu, chips and stepper, `lang="es"`, `prefers-reduced-motion` honored.
- Fidelity: side by side with the PNG exports at 390 and 1440 (PNG wins for look, `page-spec.md` for fields). Dark mode: readable (AA contrast) and consistent, no pixel reference.

## 8. Roadmap

| Phase | Goal | Done when |
|---|---|---|
| 0 Foundation | DevTemplate environment, template code, handoff copied | Done 2026-12-16 (`internal/Workplans/WORKPLAN-FOUNDATION.md`). |
| 1 Storefront | The whole brief: catalog, design, pages, WhatsApp order, SEO, CMS, deploy | Brief section 11 holds; `internal/Workplans/WORKPLAN-PHASE-1.md` closed. |
| 2 (not planned) | Client feedback, real Instagram links, payments if the client signs | Planned only if the demo converts. |

## 9. Decision log

Numbered, never renumbered. A decision that a code comment may cite also goes to the public `docs/decisions.md` (the task that implements it adds the entry; `docs/decisions.md` already has D1).

1. **D1** Built from DevTemplate. (2026-12-16, Foundation; in `docs/decisions.md`.)
2. **D2 Catalog fields are optional additions.** `brand`, `size`, `servings`, `benefits`, `includes`, `isCombo`, `promo`, `featured`, `freeShipping`, `variantKind` are optional (or defaulted) fields of the shared catalog schema and of `Product`. Shopify leaves them empty and still builds. Why: the brief requires Shopify mode to keep working; one schema for both sources keeps the CMS forms and the pages identical. (2026-12-16, Architect.)
3. **D3 Two WhatsApp numbers.** *Superseded by D11 (user, 2026-12-17).* Every `wa.me` link takes its number from `resolveWhatsappNumber()`: the test number `593986424406` unless `PUBLIC_ENV=production`. A guard test fails if the real number appears outside `src/data/settings/`. Why: nobody may message the client while testing. (Brief section 7, 2026-12-16, user.)
4. **D4 Settings reach the browser only as data attributes.** Client scripts never import `src/data/**`; the layout renders the values a script needs into `data-*`. Why: settings are parsed and validated in one place (`src/lib/settings`), and scripts stay pure modules that tests feed directly. (2026-12-16, Architect; kept as a convention by the user 2026-12-17, when D11 removed its original reason, keeping the real number out of bundles.)
5. **D5 One settings file for the store, the WhatsApp number in one place.** New `src/data/settings/store.json` holds contact, social, shipping, disclaimer and map. The WhatsApp number lives only in `whatsapp.json` (`phone`); the displayed phone text is formatted from it (D11). Why: two copies of the number drift; the brief asks to keep `whatsapp.json` working. (2026-12-16, Architect; approved by the user 2026-12-16. Deviates from the brief's settings list, which named `whatsappNumber` in settings.)
6. **D6 Images that the CMS edits live in page copy, not settings.** The Instagram tiles, hero and goal images are fields of `home.yaml` (`image()` fields), not of `store.json`. Why: JSON settings have no schema, so their images skip Astro's optimizer and the CMS media picker. (2026-12-16, Architect; approved by the user 2026-12-16. Deviates from the brief, which put `instagramPosts` in settings.)
7. **D7 Spanish routes.** `/`, `/tienda/`, `/tienda/<categoria>/`, `/tienda/combos/`, `/producto/<handle>/`, `/nosotros/`, `/contacto/`. All built by `src/lib/routes.ts`. Why: a Spanish-only store; one module makes a later rename a one-file change. (2026-12-16, Architect.)
8. **D8 Listing pages are static; filter chips are links.** Each category (and Combos) is its own static page. Sort and "load more" are client-side on the rendered grid (all products of the page in the HTML, cards past 12 hidden, images lazy). Why: no JS needed to filter, every chip is a crawlable URL, 108 items is small. (2026-12-16, Architect.)
9. **D9 Light theme only.** *Superseded by D12 (user, 2026-12-17).* The `.dark` tokens stay in CSS, but there is no toggle and no dark styling work. Why: the design exports are light only. (2026-12-16, Architect.)
10. **D10 Answers to the brief's open items** (user, 2026-12-16, in the brief section 12): hero default `lifestyle` (`producto` kept as a CMS option); Instagram tiles use 6 of the 7 screenshots, links to the profile until post URLs exist; hours "Lunes a viernes, 9:00 a 17:00"; Nosotros copy generic, no photo; internal record tracked; Cloudflare project and subdomain set by the user on Dec 17; until then `SITE_URL` falls back to the placeholder `https://biofitpro-store.pages.dev`.
11. **D11 One WhatsApp number in the repo** (user, 2026-12-17; replaces D3). The only number anywhere in the repo is the test number `593986424406` (shown as 0986424406), in `src/data/settings/whatsapp.json` `phone`: CMS-editable, Spanish label, Zod-validated as digits only, 8 to 15 long. The displayed phone text is formatted from the same value. Every `wa.me` link is built by `whatsappTextUrl(phone, text)`. No environment switch, no real-number guard, no production-only links. Why: the demo must never reach the client, and one number with no build-time switch is simpler to keep safe than two. Going live with the client's number is a CMS edit. Optional later: a `PUBLIC_WHATSAPP_NUMBER` env override (backlog, not built).
12. **D12 Dark mode as a demo** (user, 2026-12-17; replaces D9). Light is the default; the theme does not follow the OS; the visitor's choice is kept in `localStorage` and applied by an inline script before first paint (no flash); a very subtle icon toggle sits in the Header and the NavDrawer (the template's toggle, restyled). Components use the `.dark` tokens of the theme file; the bar is readable and consistent, not pixel-matched (there is no dark design export).

## 10. Backlog for later phases

- Real Instagram post URLs (one per tile).
- `PUBLIC_WHATSAPP_NUMBER` env override of `whatsapp.json` `phone` (D11), only if the client wants the number outside the CMS.
- Extra product photos (gallery thumbnails); a vector logo.
- Shopify or a local payment button behind `CHECKOUT_PROVIDER`.
- Playwright smoke test of the order flow if the site lives on (stage 3 of DevTemplate; `check.e2e` is empty today).
- `docs/future-improvements.md` in the project folder.
