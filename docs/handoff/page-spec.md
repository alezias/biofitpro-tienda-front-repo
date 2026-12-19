# BioFitPro EC: page-spec.md

Design file: Design tab "BioFitPro EC · Páginas" (12 artboards: 6 pages × 1440 and 390).
Stack: Astro + Tailwind v4, no React. Language: Spanish. Prices in USD. Tokens: `handoff/design/design-system/biofitpro-theme.css`.
Artboard files: `Main` (Inicio 1440), `Inicio-mobile`, `Tienda-*`, `Producto-*`, `Carrito-*`, `Contacto-*`, `Nosotros-*`.

## Shared data sources
- **products** (`products.json`): handle, title, brand, category{handle,title}, price, promo, size, servings, flavors[], includes[], benefits[], isCombo, photo.
- **categories**: 13 items (handle, title, order). Product counts are computed, not typed.
- **DEV RULE: the real number must never be reached during development; use test number `593986424406` (0986424406) in dev/tests/previews. Production build only. See BUILD-BRIEF.md section 7.**
- **settings** (new, editable in CMS): whatsappNumber (`593986424406`, shown as 0986424406), phone, city (Quito, Ecuador), address (Sector San Carlos, Flavio Alfaro y Pedro de Alvarado, esquina), hours [PENDING], tiktok (@BIOFITPRO.EC, https://www.tiktok.com/@biofitpro.ec), instagram (@biofitproec, https://www.instagram.com/biofitproec/), linktree (https://linktr.ee/biofitproec), freeShippingThreshold (30), cardSurchargePct (6), healthDisclaimer.
- **faq**: 3 items from catalog p.65 (medios de pago, tiempo de envío, valor del envío).
- WhatsApp link: `https://wa.me/{whatsappNumber}?text={encoded message}`.
- Product without photo: show the drawn jar placeholder; real packshots drop into `product.photo`.

## Global blocks
### Barra superior (announcement)
- `text` (settings: free shipping threshold + same-day Quito). Dark band, centered.
### Header
- `logo` (image), `navLinks[]` {label, href}: Inicio, Tienda, Combos, Nosotros, Contacto.
- `whatsappButtonLabel` ("WhatsApp") → settings.whatsappNumber. `cartCount` (from cart state). Mobile: logo, cart, menu button.
### Footer
- `brandName`, `tagline`, `whatsappButtonLabel`.
- `shopLinks[]` (category title → href), `helpLinks[]`, contact (settings: whatsapp, city, address, tiktok).
- `legalLine` ("© year BioFitPro EC. Precios en USD."), `healthDisclaimer` (one line).
### Product card (repeatable)
- Uses: product. Fields: photo, badges (Combo if isCombo, Oferta if promo), brand, title (→ product page), meta (size · N sabores), price, add-to-cart button.
### Section heading (repeatable)
- `eyebrow` (uppercase label), `title` (one word can be emphasized), `lead` (optional), `linkLabel` + `linkHref` (optional).

## 1. Inicio
| # | Section | Content fields | Content used |
|---|---|---|---|
| 1 | Hero | eyebrow, headline (+ emphasized words), lead, primaryButton{label,href}, whatsappButton{label}, chips[2], heroImages[2], featuredProduct (card shown on image) | products (1 featured), settings |
| 2 | Category tiles (compact, ~76 px: icon, name, count, arrow; 4 columns, 2 on mobile) | heading, linkLabel; tiles = 8 chosen categories (icon, accent kind: default/kids/fem/masc). Option for later: packshot tiles once product photos exist | categories + count |
| 3 | Destacados | heading, linkLabel; products[8] flagged `featured` | products |
| 4 | Cómo pedir (merged: old "Por qué" + "3 pasos") | eyebrow, heading; steps[4] {number, title, text}: elegir, enviar por WhatsApp, pagar y recibir, entrega rápida (includes free shipping); buttonLabel "Empezar mi pedido" → **Tienda** (not WhatsApp) | static + settings (freeShippingThreshold, cardSurchargePct) |
| 5 | Redes sociales | eyebrow, heading, lead; **Instagram card**: logo badge, handle, followLabel + link, images[6] (latest posts, 3×2 grid; CMS images or a feed), profileButtonLabel; **TikTok card**: logo badge, handle, followLabel + link, official TikTok creator embed (see below), fallback profile button | settings (instagram, tiktok) |
| 6 | Tu objetivo (3 goals) | heading, lead; goals[3] {number, title, text, image/product, linkLabel, linkHref (category)} | products or categories |
| 7 | Combos ("Arma tu combo") | heading, lead, linkLabel; combos[3] = products where isCombo (photo, title, includes[] list, price, buttonLabel → WhatsApp) | products (isCombo) |
| 8 | FAQ teaser | heading, lead, buttonLabel; items[3] {question, answer}, first one open | faq |
| 9 | Ofertas por WhatsApp | heading, lead, fieldLabel, placeholder, buttonLabel, helper text | settings |

### Redes: TikTok embed
The TikTok card is a mockup of the official creator embed. At build time replace `.tt-embed` with TikTok's code, driven by `settings.tiktok` (handle `biofitpro.ec`):

```html
<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@biofitpro.ec" data-unique-id="biofitpro.ec" data-embed-type="creator" style="max-width: 780px; min-width: 288px;">
  <section><a target="_blank" href="https://www.tiktok.com/@biofitpro.ec?refer=creator_embed">@biofitpro.ec</a></section>
</blockquote>
<script async src="https://www.tiktok.com/embed.js"></script>
```
Load `embed.js` only on this section (Astro island or inline script on Inicio). Keep the "Ver perfil en TikTok" link as a fallback when the script is blocked. The embed's own look (avatar, follower info, video grid) is set by TikTok, so the card only supplies the frame, header and follow button. Until the embed's frame has loaded (a few seconds), a placeholder in the same space shows the handle and six tiles, filled from the optional CMS list `tiktok.covers` (up to six video covers) or left as empty tiles; it links to the profile, and stays when the script is blocked. The script starts loading about 1200 px before the card reaches the screen.
Instagram has no free profile embed, so its tiles are placeholders for 6 post images (CMS field list `instagramImages[6]`, each with alt text and link to the post).

### Hero alternativo (lifestyle)
Variant of section 1 (design file: "Hero alternativo"). Same fields as the standard hero plus `heroPhoto` (full-bleed lifestyle image, 1920×1080, subject on the right, left 35% kept calm for text) and `heroPhotoAlt`. Left-to-right dark green scrim keeps text readable; the product card and packshot overlay sit on top. Offer as a CMS option: `heroVariant: "producto" | "lifestyle"`. On mobile the photo is full-bleed behind the copy with a bottom scrim, and the product card is hidden.

## 2. Tienda / Categoría
| # | Section | Content fields | Content used |
|---|---|---|---|
| 1 | Breadcrumb | auto from route | category |
| 2 | Category header | title, description, badge ("Envío gratis desde $30") | category, settings |
| 3 | Filter chips | chips[] = "Todos" + categories; active chip shows count; horizontal scroll on mobile | categories |
| 4 | Toolbar | sort options: Más pedidos, Precio menor a mayor, Precio mayor a menor; result count text | products |
| 5 | Product grid | cards, 4 columns (2 on mobile), 12 per page | products |
| 6 | Load more | buttonLabel | pagination |

Note: the design shows "Suplementos y Vitaminas" (45 products). "Combos" in the nav points to the combos filter.

## 3. Producto
| # | Section | Content fields | Content used |
|---|---|---|---|
| 1 | Breadcrumb | auto | product.category |
| 2 | Gallery | main image, thumbnails[4], badge ("Envío gratis desde $30") | product.photo (+ extra images later) |
| 3 | Product info | brand, title, price, size · servings, flavor chips (single choice), size chips, benefits check list, quantity stepper, "Agregar al carrito", "Pedir por WhatsApp" (message prefilled with product, flavor, qty) | product |
| 4 | Assurance row | 3 items {icon, text} | settings |
| 5 | Relacionados | heading, linkLabel; products[4] (same category or manual) | products |

Combos: replace flavor/size with `includes[]` list. `promo` shows the orange Oferta pill next to the price.

## 4. Carrito (drawer)
| # | Section | Content fields | Content used |
|---|---|---|---|
| 1 | Header | title "Tu carrito", close button | cart |
| 2 | Free-shipping bar | message (changes below/above threshold), progress | settings.freeShippingThreshold |
| 3 | Line items | thumbnail, title, variant text (flavor · size), quantity stepper, line total | cart, products |
| 4 | Totals | subtotal, shipping ("Gratis" if ≥ $30, otherwise "Se confirma por WhatsApp"), total | cart |
| 5 | Actions | primary "Enviar pedido por WhatsApp" (builds one message with all lines + total), ghost "Seguir comprando", payment note | settings |

Desktop: 480 px drawer from the right. Mobile: sheet from the bottom, full width.

## 5. Contacto
| # | Section | Content fields | Content used |
|---|---|---|---|
| 1 | Title | eyebrow, headline, lead | static |
| 2 | Contact cards[6] | WhatsApp (highlighted), Teléfono, Dirección, Horario, TikTok, Instagram: icon, label, value, helper text | settings |
| 3 | Form | title, fields: nombre, WhatsApp, mensaje; button "Enviar por WhatsApp" opens wa.me with the typed text | settings |
| 4 | Map | Google Maps embed (iframe, lazy-loaded, 100% width, 280 px high, no border) centered on the store; field `mapEmbedUrl` in settings. Placeholder shown while loading or if blocked | settings.mapEmbedUrl |

## 6. Nosotros
| # | Section | Content fields | Content used |
|---|---|---|---|
| 1 | Story | eyebrow, headline, paragraphs[2], buttons[2], photo (picture slot) | static (draft copy) |
| 2 | Valores | heading; values[4] {icon, title, text} | static |
| 3 | Marcas | heading; brand chips[] | distinct product.brand |

## Open items
- Opening hours: still shown as [HORARIO DE ATENCIÓN]. To be agreed with the customer.
- Brand story text on Nosotros is draft wording based on the catalog (no founding date or team claims); to confirm with the customer.
- Product photos: only 5 delivered (Whey Protein, Creatina Monohidratada, Omega 3, Gomitas de Vinagre de Manzana, Combo Glúteos + Obsequio). The rest show the drawn jar placeholder; real photos are added at build time into `product.photo`. Nosotros photo slot is also pending.
- Brand spelling: "Mönverd" (with umlaut) is used everywhere in the design, including product cards. The catalog data says "Monverd", so apply this when mapping `product.brand` or fix it in the data.
- Featured flag: `products.json` has no `featured` field; the 8 on Inicio were chosen by hand.
- Logo: transparent PNG from `inputs/logo_transparent.png`, cropped to its visible area (~683×524 px of content). Used in the header at 52 px high (42 px on mobile). A vector version would be better for the final build.
- Footer: address, Instagram and TikTok are listed. The Contacto map uses the Google Maps embed you provided.

## Motion and interactions (proposal)
Static artboards cannot show motion, so it is specified here. Prefer CSS only (transitions, `@keyframes`, `animation-timeline`/IntersectionObserver for reveals), no animation library. Use the vitanexa.framer.ai reference for feel when building, within these rules; all of it respects `prefers-reduced-motion`.
- Durations: 150–200 ms for hover and press, 500–700 ms for reveals; easing `cubic-bezier(.2,.7,.2,1)`.
- Buttons: hover lifts 1 px with a slightly stronger shadow; press scales to .98. WhatsApp button: no pulse.
- Product card: hover raises 4 px, image scales to 1.04 inside its clipped frame, "+" button fills.
- Category tiles: arrow chip slides 4 px right on hover.
- Hero: packshots fade and rise 16 px on load (staggered 80 ms); price card follows. Lifestyle variant: slow 12 s zoom-in (scale 1 → 1.04) on the photo.
- Reveals: one fade-up (rise and fade, same easing) on every page, once, the first time an element is on screen. Elements already in view when the page loads animate too, in sequence. Each page sets one intensity: rich (Inicio, Nosotros, Contacto, 404) rises 28 px over 700 ms; calm (Tienda, categories, combos, product) rises 14 px over 500 ms. Rich pages reveal each section heading as one block, then its cards, steps and questions one after another; calm pages reveal only the large blocks (page header, product grid, product photo and details, related products), never every card. Elements that appear together start 70 ms apart, at most five steps (350 ms). Reduced motion shows everything at once, without movement. To keep the elements from painting and then vanishing, a head script sets a `js-reveal` flag on `<html>` (only with scripting, no reduced-motion preference and `IntersectionObserver`); the reveal targets are hidden under it from the first paint, the reveal script takes over and removes the flag, and a 3 s timer removes it if the script never runs, so content never stays hidden on screen, and print always shows it. Printing shows every reveal target in its final state, whatever its reveal state. Without JavaScript the flag is never set and the content stays visible.
- Header: becomes sticky with a bottom border after 8 px scroll; mobile menu slides down.
- Cart: drawer slides in from the right (bottom sheet on mobile) over a dimming overlay; cart badge does one small pop when an item is added; free-shipping bar fills with an animated width.
- FAQ: `<details>` open with a height transition; plus icon rotates to minus.
- Product page: thumbnail click crossfades the main image; flavor chips switch with a quick color transition.
