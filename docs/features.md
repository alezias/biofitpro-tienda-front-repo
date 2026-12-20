# Features: how they work

How each feature of the live store works, where its code and its copy live, and the numbers that matter. Editable fields are listed in full in [content-model.md](content-model.md); the reasons behind a choice are in [decisions.md](decisions.md); the task-by-task record, with the review results, is in `internal/Workplans/WORKPLAN-PHASE-1.md` (section 6b).

The store is static (Astro, Tailwind v4, no React), Spanish only, priced in USD. Orders go to WhatsApp; there is no backend and no payment on the site.

## 1. Ordering by WhatsApp

### 1.1 The cart

- The cart lives in the browser: `cartLines` in `src/lib/cart.ts`, stored under `biofitpro-cart` in `localStorage`. Pages are server-rendered; the drawer (`src/components/site/CartDrawer.astro`, markup in `src/lib/ui/cart-view.ts`) hydrates on the client.
- Copy and switches come from `src/content/settings/cart.yaml` and reach the script through `<body data-*>` (decision 4). `showSubtotal` (default off) and `showPaymentNote` (default on) are editable switches.
- Rows: a 76 px photo, the title, the flavor line, a quantity picker (buttons 36×32 px) with a "{price} c/u" hint beside it, and the line total; about 100 px per row. At 360 px the hint can be cut with an ellipsis, from 390 px it shows in full, and at 320 px it is hidden (accepted). A "Vaciar" pill empties the cart.
- Free shipping: the threshold and the card surcharge are in `store.yaml`; the shipping bar shows "Faltan {remaining} para envío gratis" until the threshold is reached.

### 1.2 The order message

- Built in `src/lib/checkout/whatsapp.ts` from the templates in `src/content/settings/whatsapp.yaml`; the link is always made with `whatsappTextUrl` (never a hand-built `wa.me` URL). One phone number exists in the repo (decision 11).
- Format: header line, `Pedido: BF-MMDD-XXXX`, one line per item `- {qty} × {title} ({variant}) — {lineTotal} · {sku}`, the shipping line, `Total`, footer. No blank lines.
- The reference is `BF-MMDD-XXXX`: the month and day, then 4 characters from an alphabet without 0, O, 1 and I (`orderRef` in `src/lib/checkout/order.ts`).
- The status message ("Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.") repeats the detail under "Detalle del pedido:" after one blank line, with no shipping line, so asking about an order can never place a second one.
- The product page's "Pedir por WhatsApp" uses the same item-line format. The Combos button sends one sentence instead of a list (`orderTemplate` in `src/content/pages/home.yaml`): "Quiero pedir el {title} por {price} ({sku})."

### 1.3 What happens on the click

1. The link is built first. If the store has no phone, nothing is saved or cleared and the note shows the error.
2. The order is saved (`placeOrder`), the cart is emptied, WhatsApp opens in a new tab from the click, and the drawer shows the sent screen.
3. A static site cannot know whether the customer pressed send. The loop closes in the chat: the store confirms stock, shipping and payment there.

### 1.4 The sent screen and "Pedidos anteriores"

- Sent screen: an inline check and "Pedido enviado a WhatsApp", the reference, an order summary box (up to 3 lines at 14 px, "y N más", Total; 12 px corners), "Abrir WhatsApp de nuevo" (the full message again), "¿No lo enviaste? Recuperar mi carrito" (puts the lines back and removes only that order), "Seguir comprando". Focus moves to the title and the live region announces it.
- Past orders live in `lastOrders` under `biofitpro-orders`: newest first, at most 4 stored (`MAX_SAVED_ORDERS`), each valid for 24 hours (`LAST_ORDER_TTL_MS`), a date more than 5 minutes ahead of the clock is invalid, a malformed entry is dropped alone. An order saved under the old single key (`biofitpro-last-order`) is migrated once; the migration never stops the cart when the browser blocks storage.
- The cap of 4 is final (owner, 2026-12-20): placing a 5th order drops the oldest.
- The table "Pedidos anteriores" appears on the sent screen and in the normal cart: the newest 3 orders that are not the one on the sent screen, 1 row collapsed, "Ver N más" to expand, each row with the reference, the time and "Consultar pedido" (the status message).
- A known quirk: placing a 4th order pushes the oldest out at once, and restoring the 4th does not bring the oldest back.

## 2. Product page

- Phone sticky bar (`ProductInfo.astro`): row one is the quantity stepper and "Agregar al carrito", row two is "Pedir por WhatsApp" at full width; the same element is moved into the bar, so its link keeps updating with the flavor and quantity. Both buttons are 48 px on phone and 56 px on desktop; the bar adds the device's bottom inset.
- Photo zoom (`ProductGallery.astro`, `ProductPhotoZoom.astro`, `src/lib/ui/photo-zoom.ts`), behind `imageZoom` in `src/content/pages/product.yaml` (on by default; off gives the same pages as before, with no script): a round chip at the photo's top-right (`zoomInLabel` / `zoomOutLabel`), or a click on the photo, toggles a 40% zoom. On a phone the photo area grows 1.4× in place and pushes the content down; on desktop the photo scales 1.4× inside its frame and follows the pointer, clamped to the frame. Esc or the chip closes it; a tap elsewhere does not. The photos are small (median 387 px wide), so the zoom shows size more than detail on about half of the catalog; sharper zoom needs larger source photos.

- Breadcrumb (`Breadcrumb.astro`, `productCrumbs` and `phoneTrail` in `src/lib/catalog/product-page.ts`): the route is Inicio / Tienda / Categoría / Producto on every size; the "Tienda" label is `breadcrumbShop` in `product.yaml`. On phones a larger trail replaces the full route: "‹ Tienda / Proteínas" on a product page and "‹ Tienda" on a category page (15 px semibold, 44 px links, one line; a very long category name is cut with an ellipsis, Tienda never; the longest real one, "Suplementos y Vitaminas", fits at 320 px). The search page keeps its plain breadcrumb.

## 3. Search

- `src/lib/catalog/search.ts` ranks the matches in tiers, best first: title prefix, then title words, then the same with the brand, then with the category names, then with the tags (each tier also accepts what the earlier ones matched; descriptions are not searched). A query needs 2 characters (`SEARCH_MIN_CHARS`); the header panel shows up to 6 (`SEARCH_MAX_RESULTS`) and a "toda la tienda" link; the results page is `/buscar/` (not indexed, not in the sitemap).
- The index is a static JSON built with the site (`src/pages/search-index.json.ts`); the CMS preview does not refresh it until the next build.

## 4. Brand metadata and SEO

- Favicons, the apple-touch icon, the web manifest and the 1200×630 share image come from the BioFitPro logo and palette; `src/lib/seo/brand.ts` holds the theme colour.
- Every page has a title, description, canonical URL, Open Graph and Twitter tags; the sitemap and `robots.txt` follow `SITE_URL`; each product page has JSON-LD. The 404 page is the store's own.

## 5. Inicio: "Síguenos" and the TikTok card

- The TikTok creator embed loads when its card nears the screen (`src/lib/home/tiktok.ts`). Until it has drawn, a screenshot of the widget links to the profile: `src/assets/site/tiktok/widget-mobile.png` and `widget-desktop.png` (replace a file under the same name to refresh it; the README in that folder explains how to capture one). If a screenshot is missing, a coded placeholder shows instead. The placeholder fades out when the embed's frame has grown to the embed's size; if TikTok never draws, it stays as the link.
- Home order: hero, categories, featured, how to order, Síguenos, goals, combos, FAQ, offers.

## 6. Deploy

- Cloudflare Worker `biofitpro-store` at https://biofitproec.alezias.com. `wrangler.jsonc` sets the assets folder, the store's own 404 page and the custom domain. Every push to `main` builds and deploys; other branches get preview builds. Preview links (`*-biofitpro-store.<account>.workers.dev`) are off by default: turn on "Preview URLs" in the Worker's Domains tab when a customer needs to see a branch before it merges (the link appears in Cloudflare's comment on the PR; the links are public). `[skip ci]` in a commit message should skip its Cloudflare build (not tested here; GitHub Actions also reads it, so the repo's CI would be skipped too).
- The deploy and version commands in the dashboard must stay flag-free (`npx wrangler deploy`, `npx wrangler versions upload`): flags override `wrangler.jsonc`.
- Variables: `CHECKOUT_PROVIDER=whatsapp`, `COMMERCE_PROVIDER=content`, `NODE_VERSION=26`, `SITE_URL`. Cloudflare restores a build cache, so a content-schema change needs tolerant reads of new fields (`?? []`).

## 7. Quality

- Whole-`src` mutation score 97.45% at the last measure (CI run 50568375634, 2026-12-20, after Waves 16 to 19: 3742 mutants killed, 94 survived, 4 timed out; every file is above 80, the lowest are `env.ts` 83% and `variant.ts` 84%, mostly equivalent mutants; floors: 75 overall, 80 per file); `src/content.config.ts` is left out of the mutated files. Coverage floors are 80/80/90/80 (statements/branches/functions/lines) and the suite is well above them (2026-12-20: 99.88% statements, 98.76% branches, 100% functions, 2661 tests in 98 files). How to measure and read them: [development/testing.md](development/testing.md).
