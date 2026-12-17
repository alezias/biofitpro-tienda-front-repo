# BioFitPro EC storefront: build brief

For the building team (Lead, Builders, Reviewer, Architect, Foundation roles from DevTemplate, working in T3Code). Written 2026-12-16 from the planning thread. Read this whole file first; it is the single entry point.

## 1. Goal and deadline

A deployable, CMS-manageable online store for BioFitPro EC (sports nutrition and supplements, Quito, Ecuador). It is a high-end personalized demo for a potential client, not a commissioned product yet, so polish and a working order flow matter more than completeness.

- Target: live on Cloudflare Pages on **Dec 18**. Hard limit **Dec 23**.
- Stack: Astro 7 + Tailwind CSS v4, static output, no React. Spanish only, prices in USD.
- Orders go out by **WhatsApp** (no payment gateway, no accounts). The checkout must stay swappable for Shopify or a local payment button later.

## 2. Where everything is (Alejandro's PC)

Project root: `C:\Users\aleja\DesignWork\StoreFronts\BioFitPro_project` (called `<P>` below).

| What | Path | Notes |
|---|---|---|
| This repo | `<P>\biofitpro-tienda-front-repo` | Empty, no commits. Remote `https://github.com/alezias/biofitpro-tienda-front-repo.git`. Check with `gh repo view` that it is private; if it is not, stop and tell Alejandro. |
| Template (source of the app) | `C:\Users\aleja\DesignWork\StoreFronts\astro-njx-store-template`, branch `main` | Content collections, WhatsApp checkout and SKU validation are merged (PR #1). `docs/content-model.md` is its glossary. Remote `github.com/alejandromesias/astro-njx-store-template`. |
| Dev framework | `C:\Users\aleja\DesignWork\DevTemplate`, branch `main` | `PLAYBOOK.md`, stages 0 to 4. Preset `astro` (Astro without React) is the default. |
| CMS | `C:\Users\aleja\DesignWork\CMSProject\AnangkeCMS` | Alpha, local, single user. See section 9. |
| Catalog data | `<P>\handoff\catalog\products.json` | 108 products, 13 categories. `review.html`, `summary.md`, `sku-scheme.md`, `catalog-palette.md` beside it. |
| Product photos | `<P>\handoff\catalog\images\<handle>.webp` | Transparent cut-outs, max 1200 px. Raw crops in `images\raw\`. |
| Design system | `<P>\handoff\design\design-system\` | `biofitpro-theme.css` (tokens), `design-system.md`, `fonts\` (Fraunces, 4 woff2). |
| Page design | `<P>\handoff\design\page-spec.md` and `<P>\handoff\design\export\` | `png\` and `html\` of 6 pages in desktop (1440) and mobile (390), plus cart and a lifestyle hero variant. The HTML is reference only, not production code (classes `bf-*`). |
| Imagery | `<P>\handoff\assets\` | `hero-lifestyle.jpg`, `goal-*.jpg` (AI-generated, see `credits.md`), `instaCaptures\` (7 screenshots of real Instagram posts, not square). |
| Map embed | `<P>\handoff\design\export\Map Embeding.txt` | Google Maps iframe for Contacto. |
| Source catalog | `<P>\Resources\` | 66 catalog page PNGs, `logo.jpg`, `Links.txt`. Read-only. |
| Logo | `<P>\handoff\design\inputs\logo_transparent.png` | Transparent PNG. No vector needed. |
| Future ideas | `<P>\docs\future-improvements.md` | Out of scope now. |

Do not modify anything under `Resources\` or `handoff\`. Copy what you need into the repo (section 4).

## 3. Decisions already made (do not reopen)

- **Brand spelling:** "Monverd", no umlaut, everywhere (the design shows "Mönverd"; fix it when building).
- **WhatsApp numbers (hard rule):** the real number `593963744467` (shown as 0963744467) is the number to **display and to use in the production build only**. It must **never be reached during development**: no test, script, dev server, preview, screenshot run, or agent may open, call or message it. All development and testing use the **test number `593986424406`** (0986424406). See section 7 for how to enforce this. **Free shipping** from $30; card or PayPal payments add 6%.
- **Contact:** Quito, Ecuador. Address: Sector San Carlos, Flavio Alfaro y Pedro de Alvarado, esquina. TikTok `@biofitpro.ec`, Instagram `@biofitproec`, Linktree `https://linktr.ee/biofitproec`. **Opening hours: keep the placeholder** `[HORARIO DE ATENCIÓN]` as a CMS field.
- **No legal pages, no account page:** hide account, privacy, terms (and favorites). Footer keeps a one-line health disclaimer: "Estos productos no son medicamentos ni reemplazan una alimentación equilibrada. Consulta a tu médico." No footer link may point to a page that does not exist.
- **Featured on Home:** the same 8 products as in the design export (`inicio-desktop.html`). Add a `featured` flag and set it for those 8.
- **Nosotros photo:** leave the slot blank (hide the picture or show the neutral placeholder). Copy there is draft wording; do not invent claims.
- **SKUs are permanent.** Use exactly the SKUs in `products.json` (`sku` and `variantSkus`). Never renumber. Scheme in `handoff\catalog\sku-scheme.md`.
- **Keys in English, values in Spanish.** Spanish labels for the CMS come from `docs/content-model.md`.
- **Vibazina** (a medicine) and the other flagged products are sold as normal products in the demo. Keep each product's `reviewNote` (internal, never rendered).
- Imagery is AI-generated demo material. Real Instagram posts are used for the Instagram tiles.

## 4. Bootstrap (Foundation, stage 0)

**Status: done 2026-12-16.** `main` holds the template files (template commit `546b014`), the DevTemplate environment (synced to `8bb9e38`, preset `astro`, npm, mutation `off`, `github: private-free`) and `docs/handoff/`. `npm run check` is green and CI passes on pull requests. Deviations from the steps below:
- Item 1: files come from the template's `origin/main`; its local `main` was 15 commits behind.
- Item 4: a Vitest file now sits next to every `.ts` file under `src/` (100 % lines, no coverage exclusions). `scripts/test-sku.mjs` and `test-whatsapp.mjs` were ported and removed; `test:shopify` stays.
- Item 5: the GitHub ruleset and branch protection are not available (private repo, free plan). Nothing on GitHub blocks a merge, so merge only when `fast gates` and `e2e and browser` are green. CodeQL and the SARIF upload are off for the same reason (`security.yml` keeps only a weekly audit).
- Internal record: `tracked` (assumed, item 5 of section 12 still open).
- Rules for later stages: every new `.ts` under `src/` needs a `*.test.ts` next to it; a mutation run on request is `gh workflow run mutation-branch.yml -f ref=<branch>`.

The log is in `internal/Workplans/WORKPLAN-FOUNDATION.md`. The original steps follow.

Follow DevTemplate `PLAYBOOK.md` and `stages/0-bootstrap.md`, `stages/1-stack.md`.

1. In `<P>\biofitpro-tienda-front-repo` bring in the template's `main` files (no template git history; record the template commit SHA in the first commit message and in `README.md`). Do not copy `node_modules`, `dist`, `.astro`, `submit-assets` or the demo screenshots.
2. Run the scaffold with: preset `astro`, package manager `npm`, mutation `off`, not open source, name/slug `biofitpro-store`, title "BioFitPro EC", repo `alezias/biofitpro-tienda-front-repo`. Internal record: `tracked` (assumed; Alejandro did not specify; confirm with him if it matters).
3. Node 26 is required by DevTemplate and the CMS; check `node -v`.
4. **Gate risk:** DevTemplate's coverage floors require a test next to every `.ts` file under `src/`, and the template's `src/lib/**` mostly has none (its tests are `scripts/test-*.mjs`). Port those tests to Vitest as part of stage 1. If this threatens the Dec 18 date, the Lead asks Alejandro before excluding anything from coverage (stage 2 says exclusions need approval). Keep logic in `.ts` modules; `.astro` files are not covered.
5. Make the first commit through the hook, push `main`, set the GitHub ruleset per `stages/github-manual.md` (with Alejandro's go-ahead).
6. Copy the handoff material the build needs into the repo under `docs/handoff/`: `page-spec.md`, `design-system/`, `export/png/` and `export/html/`, `catalog/products.json`, `catalog/sku-scheme.md`, `catalog/catalog-palette.md`. Images go to `src/assets/` (section 5), not `docs/`.

## 5. Content: catalog migration (stage 1, can run in parallel with section 6)

Write a one-off, re-runnable import script (`scripts/import-biofitpro-catalog.mjs`, with a test) from `products.json` to the template's collections. Keep the script; it documents the mapping.

**Schema gap to close first (Architect decides, then Builder):** the template's `products` schema has `title, sku, description, images, price, compareAtPrice, variants, tags, categories, order, reviewNote, catalogPage` but not what the design needs. Add as explicit optional fields, with `.describe()` and a Spanish CMS label each, and update `docs/content-model.md`:
`brand`, `size`, `servings`, `benefits` (list of text), `includes` (list of text, for combos), `isCombo`, `promo` (label text, e.g. "3 x $50.00"), `featured`. Shopify mode must keep working (`npm run test:shopify`); these fields are optional there.

Mapping:
- `handle` is the file name (`src/content/products/<handle>.md`); `sku`, `title`, `price`, `catalogPage`, `reviewNote` map straight across.
- `flavors` and `variants` become `variants[]` with the SKUs from `variantSkus`; a product with none gets one variant `Default` with the product SKU. Variant price = product price.
- Photo: copy `handoff\catalog\images\<handle>.webp` to `src/assets/products/<handle>.webp` and reference it (`images[0].src`, `alt` = title). Photos flagged `poor`/`check` in `products.json` still ship; show them at card size only.
- Categories: 13 files in `src/content/categories/` with `skuCode` (see `sku-scheme.md`), `order`, and an accent kind (`kids`, `fem`, `masc`, default) for the category colors. Category image optional.
- The SKU build check must pass for all 108 products and all variants. `npm run sku:next -- <CODE>` must keep working.
- 108 products at card size: run images through Astro's image pipeline (sizes, lazy loading). Do not commit the raw crops.

Data caveats (from `summary.md`; read it): 33 products still have open review flags (unclear brand, size or flavor, contents, photo quality). Fibra Chupa says 400 g in the catalog but its label looks like 300 g (keep as is, note in `reviewNote`). Do not feature "Gomitas de L-Arginina" (kids) in the hero or Home sections: its jar shows cartoon characters.

## 6. Design implementation (stage 1 and 2)

Source of truth: `page-spec.md` for structure and fields, `design-system.md` + `biofitpro-theme.css` for tokens, the PNG exports for the look. Where they disagree, the PNG wins for look and `page-spec.md` for content fields.

- Tokens: paste `biofitpro-theme.css` over the `@import`/`@theme`/`.dark` part of `src/styles/global.css`. Self-host Fraunces from `public/fonts/` (four woff2 files; do not load Fraunces from Google Fonts). Manrope comes from Google Fonts as in the design system; self-hosting it is welcome if cheap.
- The template's old color names (`paper`, `tile`, `ink`, `muted`, `line`, `pine`) are already mapped by the theme file; components should move to the new tokens.
- Components: buttons (primary, secondary, ghost, WhatsApp, inverse), product card, category chip, badges (Combo, Oferta, Envío gratis, Nuevo), price, inputs, benefit list, section heading with eyebrow. Rebuild with Tailwind utilities in `.astro` files, vanilla scripts only.
- Pages (template page → design page): `home` → Inicio (9 sections, see page-spec; hero has a `heroVariant` field `producto` | `lifestyle`, both implemented, default `producto` until Alejandro chooses); `collection` → Tienda/Categoría (filter chips, sort, grid of 4, 12 per page, load more); `product` → Producto; cart drawer in `Layout.astro` → Carrito; `contacts` → Contacto; `about` → Nosotros. Reshape `src/lib/pages/schema.ts` and `src/content/pages/*.yaml` to the page-spec fields; remove demo-only fields (themeBar, colophon env copy, demo notes).
- Header nav: Inicio, Tienda, Combos (the combos filter of Tienda), Nosotros, Contacto. Announcement bar above the header: free shipping over $30 and same-day delivery in Quito.
- Global settings in `src/data/settings/` (CMS-editable): `whatsappNumber`, `phone`, `city`, `address`, `hours`, `tiktok`, `instagram`, `linktree`, `freeShippingThreshold`, `cardSurchargePct`, `healthDisclaimer`, `mapEmbedUrl` (the `src` of the iframe in `Map Embeding.txt`), `instagramPosts[6]` (image, alt, link). Keep the existing `whatsapp.json` and `sku.json` working.
- Imagery: hero and goal images from `handoff\assets\` into `src/assets/site/`. The 7 Instagram screenshots are not square: crop to square at build time or with a small script into `src/assets/instagram/` (6 tiles; pick the 6 best; the video previews get a play icon). Each tile links to its post; the post URLs are **not provided yet** (open item), so link to `https://www.instagram.com/biofitproec/` until Alejandro adds them. Never hotlink Instagram's image URLs.
- TikTok: the official creator embed per `page-spec.md` (load `embed.js` only on that section; keep the "Ver perfil en TikTok" fallback link).
- Motion: CSS only, per the page-spec motion proposal; respect `prefers-reduced-motion`; no animation library.
- Quality bar: Lighthouse mobile performance 85 or more on Inicio and Producto, no layout shift from images, keyboard and focus states per the design system, `lang="es"`.
- SEO: per-page title and description from the pages collection, Open Graph image, `sitemap.xml`, product JSON-LD (name, brand, SKU, price in USD, availability), `robots.txt`.

## 7. Checkout (stage 2)

**Two-number rule.** Add a small module `src/lib/checkout/whatsapp-number.ts` (with tests) exporting `resolveWhatsappNumber()`: in dev, test and preview (`import.meta.env.DEV`, `NODE_ENV=test`, or any build where `PUBLIC_ENV` is not `production`) it returns the test number `593986424406`; only when `PUBLIC_ENV=production` (set in Cloudflare Pages production env, nowhere else) it returns the real number from `src/data/settings/whatsapp.json`. Every wa.me link, including the contact form and floating button, must go through this function. The *displayed* phone text on pages may show the real number, but must not be a clickable `wa.me`/`tel:` link outside production builds. Fixtures and tests use only the test number. Add a guard test that scans `src/`, `scripts/` and test files and fails if the real number (`593963744467` or `0963744467`) appears anywhere other than `whatsapp.json`/`settings` and the guard's own allow-list. The Reviewer checks this on every PR. Cloudflare preview deployments are not production, so they use the test number. Nobody clicks a real wa.me link to the real number while testing.

Use the template's WhatsApp adapter (`CHECKOUT_PROVIDER=whatsapp`, `COMMERCE_PROVIDER=content`). It builds one `https://wa.me/593963744467?text=...` message with every line (title, variant, SKU, quantity, line total), the total, and the shipping note ("Envío gratis desde $30" or "Se confirma por WhatsApp"). Product pages have "Pedir por WhatsApp" for a single item. The contact form opens WhatsApp with the typed text. Keep the adapter interface so Shopify can be switched on later without touching pages. Add tests for the message builder (long carts, special characters, accents, URL length).

## 8. stages, roles and flow

Follow DevTemplate's roles (`internal/Roles/*.md` after scaffolding). Suggested stages; the Lead adjusts after the Architect's gap review:

| stage | When | Work | Parallel |
|---|---|---|---|
| 0 Foundation | Dec 17 morning (**done 2026-12-16**) | Section 4 | alone |
| 1 Data and shell | Dec 17 | (a) schema + catalog import (section 5); (b) tokens, fonts, layout, header/footer, components (section 6) | a and b together |
| 2 Pages | Dec 17 evening to Dec 18 | Inicio, Tienda, Producto, cart drawer + WhatsApp, Contacto, Nosotros, settings | up to 3 pages at once, not touching the same files |
| 3 Polish and ship | Dec 18 | SEO, motion, Lighthouse, mobile QA, CMS hookup (section 9), deploy (section 10) | partly |

Rules from DevTemplate apply: builders work in worktrees, never push to `main`, the Lead opens PRs, the Reviewer reviews, nobody merges unless Alejandro asks. If a stage slips, drop in this order: motion polish, Nosotros polish, TikTok embed, extra page variants. Never drop: working catalog, WhatsApp order, Spanish copy, SKUs.

## 9. CMS hookup (AnangkeCMS, local)

Follow `AnangkeCMS\docs\own-site.md`: `npm run site:deps -- <path to this repo>`, a preview site config `preview-render-server\sites\biofitpro.config.ts` with `uiHints` taken from the Spanish labels in `docs/content-model.md` (the table there is the master), `cms.config.ts` with `site: 'biofitpro'` and `remote` set to the repo, `publish.buildCheck: 'always'`. Check on the real site: products, categories, pages and settings list as editable; edit a price and a benefit; the preview shows it; Publish makes one commit. Note the CMS runs `content.config.ts` in plain Node, where `import.meta.env` does not exist (the template already falls back). Report anything that does not work to Alejandro; do not change the CMS repo without asking.

## 10. Deploy

Cloudflare Pages, free tier, git-connected to the repo, build `npm run build`, output `dist`, env `COMMERCE_PROVIDER=content`, `CHECKOUT_PROVIDER=whatsapp`, Node 26 if the platform supports it (otherwise the newest supported). Alejandro creates the Cloudflare project and adds the CNAME on his subdomain (manual). A CMS publish pushes to `main`, which redeploys.

## 11. Definition of done

- [ ] `npm run check` green, CI green, `npm run build` works.
- [ ] 108 products, 13 categories; SKU check passes; every product page renders; images optimized.
- [ ] All 6 pages and the cart match the PNG exports on desktop and mobile (side by side review).
- [ ] An order from a multi-item cart opens WhatsApp with the right message and total (tested with the test number only; the guard test passes; the production build uses the real number, verified by reading the built HTML, not by clicking).
- [ ] No link in header or footer leads to a missing page; disclaimer present; account, privacy, terms hidden.
- [ ] Brand spelling "Monverd"; no "Mönverd" anywhere.
- [ ] CMS edit-preview-publish works once on the real repo.
- [ ] Live URL on Alejandro's subdomain; Lighthouse and mobile checks noted in the PR.
- [ ] `README.md` explains: how to run, env vars, content layout, SKU rules, how to add a product, how to run the CMS.

## 12. Open items for Alejandro (ask, do not block)

1. Default hero: `producto` or `lifestyle`?
Ans: lifestyle first, producto as fallback if necessary
2. The 6 Instagram post links (and which 6 of the 7 screenshots).
Ans:trimmed to 6
3. Opening hours (placeholder stays until then).
Ans: 9am-5pm, Monday to Friday
4. Nosotros copy and photo.
Ans: Generic, no photo
5. Internal record: tracked in the repo or private?
Ans: tracked because the whole repo is private anyway
6. Cloudflare project and the subdomain name.
Ans: TBD by #9. Set on Dec 17; until then the build uses placeholders (`SITE_URL` defaults to the Pages URL).
