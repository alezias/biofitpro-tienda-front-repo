# Features: how they work

How each feature of the live store works, where its code and its copy live, and the numbers that matter. Editable fields are listed in full in [content-model.md](content-model.md); the reasons behind a choice are in [decisions.md](decisions.md); the task-by-task record, with the review results, is in `internal/Workplans/WORKPLAN-PHASE-1.md` (section 6b).

The store is static (Astro, Tailwind v4, no React), Spanish only, priced in USD. Orders go to WhatsApp; there is no backend and no payment on the site.

## 1. Ordering by WhatsApp

### 1.1 The cart

- The cart lives in the browser: `cartLines` in `src/lib/cart.ts`, stored under `biofitpro-cart` in `localStorage`. Pages are server-rendered; the drawer (`src/components/site/CartDrawer.astro`, markup in `src/lib/ui/cart-view.ts`) hydrates on the client.
- Copy and switches come from `src/content/settings/cart.yaml` and reach the script through `<body data-*>` (decision 4). `showSubtotal` (default off) and `showPaymentNote` (default on) are editable switches.
- Rows: a 76 px photo, the title, the flavor line, a quantity picker (buttons 36×32 px) with a "{price} c/u" hint beside it, and the line total; about 100 px per row. At 360 px the hint can be cut with an ellipsis, from 390 px it shows in full, and at 320 px it is hidden (accepted). A "Vaciar" pill empties the cart.
- A saved line is checked against today's catalog each time the drawer opens with lines in it (not on page load), and again after "Deshacer" and after a saved order is put back. The build writes `/cart-prices.json` (`src/pages/cart-prices.json.ts`): each variant's price, stock, names, SKU and photo; two variants with one id stop the build. `src/lib/cart-refresh.ts` reads it uncached: a new price replaces the saved one, a sold-out or removed flavor leaves the cart (both with a note above the lines, until the drawer opens again or the order is sent), and new names or photo change without a note. A file that cannot be read, is not in that form or lists nothing changes nothing, so ordering is never blocked. WhatsApp checkout only. Saved orders keep the prices they were sent with. Until the cart is opened, its badge can still count a sold-out flavor, and "Pedir solo esto" in a tab opened before a publish sends the price on that page.
- Free shipping: the threshold and the card surcharge are in `store.yaml`; the shipping bar shows "Faltan {remaining} para envío gratis" until the threshold is reached. Both values are optional: without a threshold there is no bar, badge or free-shipping line, and a text that still names `{threshold}` or `{surcharge}` without a value stops the build ([content-model.md](content-model.md), "A store without free shipping or card surcharge").

### 1.2 The order message

- Built in `src/lib/checkout/whatsapp.ts` from the templates in `src/content/settings/whatsapp.yaml`; the link is always made with `whatsappTextUrl` (never a hand-built `wa.me` URL). One phone number exists in the repo (decision 11).
- Format: header line, `Pedido: PREFIX-MMDD-XXXX`, one line per item `- {qty} × {title} ({variant}) — {lineTotal} · {sku}`, the shipping line, `Total`, footer. No blank lines.
- The reference is `PREFIX-MMDD-XXXX`: the store's `orderPrefix` setting (`BF` here; with none it is left out with its hyphen), the month and day, then 4 characters from an alphabet without 0, O, 1 and I (`orderRef` in `src/lib/checkout/order.ts`).
- The status message ("Quiero consultar mi pedido {ref} del {date} a las {time}. No es un pedido nuevo.") repeats the detail under "Detalle del pedido:" after one blank line, with no shipping line, so asking about an order can never place a second one.
- An order from a product page (the green button, or "Pedir solo este producto" in the question panel) has the same message as a cart order, with its own reference and the shipping line for its own total (`newWhatsAppOrder`). Without scripts the link's message has no reference and no shipping line. A combo card on Inicio has the same "Agregar" button as every card: it adds the combo to the cart, and its contents line names the first 3 products and "+N" for the rest. The WhatsApp order of a combo is on its product page.

### 1.3 What happens on the click

1. The link is built first. If the store has no phone, nothing is saved or cleared and the note shows the error.
2. The order is saved (`placeOrder`), the cart is emptied, WhatsApp opens in a new tab from the click, and the drawer shows the sent screen.
3. A static site cannot know whether the customer pressed send. The loop closes in the chat: the store confirms stock, shipping and payment there.
4. A direct order from a product page (`src/lib/ui/product-order.ts`) is saved with the past orders when its link opens WhatsApp (a click or a middle click). The cart is not emptied and the sent screen does not show. The same flavor and quantity keep their reference while the page stays loaded, so sending again does not add a copy. "Open in new tab" from the browser's own menu (long press or right click) tells the page nothing, so that opening is not saved.

### 1.3a The empty cart and the line text

- An empty cart hides the free-shipping bar, the totals, the send button and "Vaciar", and shows an icon, "Tu carrito está vacío", "Envío gratis desde {threshold}", a primary "Ver productos" button to `/tienda/` and four category chips (the first four categories in catalog order, `frontpage` excluded). It switches both ways without a reload when the last line is removed or a line is added. "Pedidos anteriores" stays visible under it when there is history.
- A line shows its variant and the product's `size` as "Chocolate · 4 lb" (the size alone for the default variant, the variant alone when the product has no size). The size is saved in the line (`CartLine.size`), so a cart saved before it keeps the old text. The WhatsApp message does not change.

### 1.4 The sent screen and "Pedidos anteriores"

- Sent screen: an inline check and "Pedido enviado a WhatsApp", the reference, an order summary box (up to 3 lines at 14 px, "y N más", Total; 12 px corners), "Abrir WhatsApp de nuevo" (the full message again), "¿No lo enviaste? Recuperar mi carrito" (puts the lines back and removes only that order), "Seguir comprando". Focus moves to the title and the live region announces it.
- Past orders live in `lastOrders` under `biofitpro-orders`: newest first, at most 4 stored (`MAX_SAVED_ORDERS`), each valid for 24 hours (`LAST_ORDER_TTL_MS`), a date more than 5 minutes ahead of the clock is invalid, a malformed entry is dropped alone. An order saved under the old single key (`biofitpro-last-order`) is migrated once; the migration never stops the cart when the browser blocks storage.
- The cap of 4 is final (owner, 2026-12-20): placing a 5th order drops the oldest.
- "Pedidos anteriores (n)" appears on the sent screen, in the normal cart and in the empty state: one collapsed row (a button with `aria-expanded`) that opens the table of the newest 3 orders that are not the one on the sent screen, each row with the reference, the time and "Consultar pedido" (the status message). Collapsed, it does not push the send button up on a short screen.
- A known quirk: placing a 4th order pushes the oldest out at once, and restoring the 4th does not bring the oldest back.

## 2. Product page

- Phone sticky bar (`ProductInfo.astro`), in one of two styles chosen by `mobileBar` in `src/content/pages/product.yaml`. `labeled`: row one is the quantity stepper and "Agregar al carrito", row two is "Pedir solo este producto" at full width (115 px). `compact` (the default and the shipped value): one row of 69 px with "Agregar al carrito" ("Agregar 2 al carrito" from two units) and a WhatsApp button of the same width, "Pedir solo esto", which grows into the labeled bar where the page reaches its place ([motion.md](motion.md), "The compact buy bar"). Either way it is the same buttons, so the WhatsApp link keeps updating with the flavor and quantity; the bar adds the device's bottom inset. It is sticky inside the product column, so it scrolls away before the related products and never covers them. Desktop always shows the quantity stepper and both buttons labeled, 56 px tall. With other products or another flavor in the cart the green button first opens a panel: add the product and open the cart ("Ver mi carrito", which adds nothing, when that flavor is already there), order it alone (the cart stays as it is), or cancel. A sold-out product that is not in the cart is not asked about. With an empty cart, or only that flavor in it, and without scripts, it is a plain link to WhatsApp. Which style sells more is not measured yet: the add-to-cart and WhatsApp events do not carry the style.
- Desktop fold (md and up): the photo frame is `min(560px, 100svh - 200px)` tall with the photo centered and contained, the title is 40/46 px, the gaps between price, flavor, benefits and buttons are 20 px, and the benefits (or a combo's items) are all shown in two columns from `lg`. At 1366 × 768 both buttons are on the first screen, and at 1440 × 900 the assurance row too.
- Photo zoom (`ProductGallery.astro`, `ProductPhotoZoom.astro`, `src/lib/ui/photo-zoom.ts`), behind `imageZoom` in `src/content/pages/product.yaml` (on by default; off gives the same pages as before, with no script): a round chip at the photo's top-right (`zoomInLabel` / `zoomOutLabel`), or a click on the photo, toggles a 40% zoom. On a phone the photo area grows 1.4× in place and pushes the content down; on desktop the photo scales 1.4× inside its frame and follows the pointer, clamped to the frame. Esc or the chip closes it; a tap elsewhere does not. The photos are small (median 387 px wide), so the zoom shows size more than detail on about half of the catalog; sharper zoom needs larger source photos.

- Breadcrumb (`Breadcrumb.astro`, `productCrumbs` and `phoneTrail` in `src/lib/catalog/product-page.ts`): the route is Inicio / Tienda / Categoría / Producto on every size; the "Tienda" label is `breadcrumbShop` in `product.yaml`. On phones a larger trail replaces the full route: "‹ Tienda / Proteínas" on a product page and "‹ Tienda" on a category page (15 px semibold, 44 px links, one line; a very long category name is cut with an ellipsis, Tienda never; the longest real one, "Suplementos y Vitaminas", fits at 320 px). The search page keeps its plain breadcrumb.

## 3. Search

- `src/lib/catalog/search.ts` ranks the matches in tiers, best first: title prefix, then title words, then the same with the brand, then with the category names, then with the tags (each tier also accepts what the earlier ones matched; descriptions are not searched). A query needs 2 characters (`SEARCH_MIN_CHARS`); the header panel shows up to 6 (`SEARCH_MAX_RESULTS`) and a "toda la tienda" link; the results page is `/buscar/` (not indexed, not in the sitemap).
- The index is a static JSON built with the site (`src/pages/search-index.json.ts`); the CMS preview does not refresh it until the next build.

## 4. Brand metadata and SEO

- Favicons, the apple-touch icon, the web manifest and the 1200×630 share image come from the BioFitPro logo and palette; `src/lib/seo/brand.ts` holds the theme colour.
- Every page has a title, description, canonical URL, Open Graph and Twitter tags; the sitemap and `robots.txt` follow `SITE_URL`; each product page has JSON-LD. The title of every page but the home page is "<page> — <store name>" (`src/lib/seo/title.ts`). The 404 page is the store's own: a search box and the first four categories under its buttons.
- Nosotros: the brand chips link to the search results of their brand, the values are a 2 × 2 grid on phones, and a closing band ("¿Listo para pedir?") comes before the footer. The home page's questions can have anchors: a link to `/#<anchor>` opens that question (`src/lib/ui/faq-links.ts`), and the footer's payment and shipping links use this.

## 5. Inicio: "Síguenos" and the TikTok card

- The TikTok creator embed loads when its card nears the screen (`src/lib/home/tiktok.ts`). Until it has drawn, a screenshot of the widget links to the profile: `src/assets/site/tiktok/widget-mobile.png` and `widget-desktop.png` (replace a file under the same name to refresh it; the README in that folder explains how to capture one). If a screenshot is missing, a coded placeholder shows instead. The placeholder fades out when the embed's frame has grown to the embed's size; if TikTok never draws, it stays as the link.
- Home order: hero, categories, featured, how to order, Síguenos, goals, combos, FAQ, offers. Síguenos has one card per account that is set (Instagram, TikTok): with neither, the whole section is left out, heading included.
- No form asks for a phone number: WhatsApp already shows the sender's number to the store. The offers section of Inicio is one button that opens the offers message (`offersTemplate`). The contact form has an optional name and a required message; with a name the message is `contactTemplate`, without one it is `contactTemplateNoName`.
- Contacto on a phone: the WhatsApp card stays full width, phone, hours and address are three rows of one card, and TikTok and Instagram are two chips on one row (from `sm` up the six tiles are unchanged). The map is 300 px high on a phone and 360 px from `sm` up; its embed link names the coordinates of the store. The footer's contact column shows the same `hours` as the contact page. With a missing detail (address, hours, map, an account), its card, chip, line or link is left out too; see [content-model.md](content-model.md).

## 6. Deploy

- Cloudflare Worker `biofitpro-store` at https://biofitproec.zirqi.com. `wrangler.jsonc` sets the assets folder, the store's own 404 page and the custom domain. Every push to `main` builds and deploys; other branches get preview builds (the `staging` branch collects a wave for testing; see [development.md](development.md), "Staging"; a preview build is `noindex`). Preview links (`*-biofitpro-store.<account>.workers.dev`) are turned on by `preview_urls` in `wrangler.jsonc`; the same switch in the dashboard is "Version URLs", in the Worker's Settings, "Domains & Routes" (the link appears in Cloudflare's comment on the PR; the links are public). `[skip ci]` in a commit message should skip its Cloudflare build (not tested here; GitHub Actions also reads it, so the repo's CI would be skipped too).
- The deploy and version commands in the dashboard must stay flag-free (`npx wrangler deploy`, `npx wrangler versions upload`): flags override `wrangler.jsonc`.
- Variables: `CHECKOUT_PROVIDER=whatsapp`, `COMMERCE_PROVIDER=content`, `NODE_VERSION=26`, `SITE_URL`. Cloudflare restores a build cache, so a content-schema change needs tolerant reads of new fields (`?? []`).

## 7. Quality

- Whole-`src` mutation score 97.45% at the last measure (CI run 50568375634, 2026-12-20, after Waves 16 to 19: 3742 mutants killed, 94 survived, 4 timed out; every file is above 80, the lowest are `env.ts` 83% and `variant.ts` 84%, mostly equivalent mutants; floors: 75 overall, 80 per file); `src/content.config.ts` is left out of the mutated files. Coverage floors are 80/80/90/80 (statements/branches/functions/lines) and the suite is well above them (2026-12-20: 99.88% statements, 98.76% branches, 100% functions, 2661 tests in 98 files). How to measure and read them: [development/testing.md](development/testing.md).

## 8. Analytics (GA4, Meta Pixel, TikTok Pixel)

- **Off until set, twice.** A service loads only when its ID is in `src/content/settings/analytics.yaml` (`ga4Id`, `metaPixelId`, `tiktokPixelId`; edited in the CMS or the file), and the whole layer only when the build has `ANALYTICS=on`. Set that variable only in the Cloudflare **production** environment, so preview and branch builds never send data. As a second guard, a build whose `WORKERS_CI_BRANCH` (set by Cloudflare) is any branch other than `main` is off even with `ANALYTICS=on`; a local build has no branch variable and follows `ANALYTICS` alone. Without the switch or without any ID the built pages carry no analytics attribute or tag script and the page carries no analytics script and the browser makes no request to the tag hosts (googletagmanager.com, connect.facebook.net, analytics.tiktok.com). The page loads its fonts from its own origin (see [theming.md](theming.md)), and on Inicio the TikTok card's embed loads as before. An `ANALYTICS=on` build with IDs adds `data-analytics` to `<body>`; a script then adds each service's own tag once the page has loaded and the browser is idle, so it costs no LCP or CLS.
- **What is measured.** Page code calls only `track(event, data)` from `src/lib/analytics`; each adapter (`ga4.ts`, `meta.ts`, `tiktok.ts`) holds one table from our events to its service's names:

  | Our event | When | GA4 | Meta Pixel | TikTok Pixel |
  | --- | --- | --- | --- | --- |
  | `page_view` | each page load (the path, no query string) | `page_view` | `PageView` | `page` (`ttq.page()`) |
  | `view_item` | the product page opens | `view_item` | `ViewContent` | `ViewContent` |
  | `add_to_cart` | an add button is pressed, on a card, a search result or the product page | `add_to_cart` | `AddToCart` | `AddToCart` |
  | `search` | a search text of 2 or more letters stays unchanged for 1 s, or Enter or "Ver todos" is used; a text with an `@` or with 7 or more digits is not reported | `search` | `Search` | `Search` |
  | `order_sent` | the WhatsApp order is opened from a real placement: "Enviar pedido por WhatsApp" in the cart, or the order link of a product page, by a click or a middle click (where the panel opens, only its choice in the panel, not the button that opens the panel). Not when an order is reopened from "Pedidos anteriores" or the sent screen | `generate_lead` | `Lead` | `Contact` |

  TikTok has no standard event called Lead (it is only a campaign objective); the standard event for a visitor who gets in touch is `Contact`. Values are in dollars with `currency: USD`; an item is the SKU, name, variant, unit price and quantity. `order_sent` is the "how many orders go out by WhatsApp" number: it counts the opening of WhatsApp, not a message that was sent.
- **No personal data.** No event holds a phone number, a name, an address or contact-form text. The search text is the only free text sent. The contact form, the offers form and the hero WhatsApp buttons send no event.
- **Consent, ready but without a banner.** `consentRequired: true` in the settings: nothing loads and no event is sent until `grantConsent()` (from `src/lib/analytics`) is called; events before it are dropped, not queued; GA4 then starts with Consent Mode denied and is updated to granted, Meta and TikTok start with consent held and are then granted. `denyConsent()` stops events and tells the services that already loaded. A future banner calls them; remembering the visitor's choice across pages is that banner's job.
- **Turn it on.** 1. Put the real IDs in the analytics settings and merge. 2. Add `ANALYTICS=on` to the Cloudflare Worker's production build variables (Settings, Variables and Secrets, Build) and redeploy. 3. Check the services' own tools (GA4 DebugView or Realtime, Meta Events Manager test events, TikTok Events Manager) on the live site.

