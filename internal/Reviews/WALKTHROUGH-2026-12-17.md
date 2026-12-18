# Visual walkthrough, 2026-12-17

A short tour of the site for your visual check before the CMS hookup (3.4a) and deploy (3.5a). About 30 minutes. Note what you see; send me the list in the format at the end.

The review bar (D13): structure, then look and behavior, then content. The site should **read as the design**, not match it pixel for pixel. Copy wording, photos and catalog values are content: list them too, but they are swapped later in the CMS.

## 0. Start the site

In the repo folder (`main`, after PR #43 merges, so the QA fixes are in):

```
npm run build
npm run preview
```

Open the address it prints (usually `http://localhost:4321`). Use Chrome. For mobile, open DevTools (F12) → device toolbar (Ctrl+Shift+M) → width **390**. For desktop, a window about **1440** wide.

The designs to compare with are in `docs/handoff/export/png/` (`inicio-*`, `tienda-*`, `producto-*`, `carrito-*`, `contacto-*`, `nosotros-*`, each `-desktop` and `-mobile`).

Do each step at 1440, then at 390. Dark mode: the small toggle in the header; do one pass of every page in dark at the end.

## 1. Inicio `/`

Compare with `inicio-desktop.png`, `inicio-mobile.png`.

- Announcement bar, header (logo, menu, cart), hero (lifestyle photo, copy, two buttons, chips).
- Categories, Destacados (product cards), Cómo pedir (steps), Objetivos (goals), Combos, Preguntas (FAQ: open and close items), Ofertas (WhatsApp form), Social (Instagram tiles, TikTok card), footer.
- Motion: sections fade up once as you scroll; cards lift on hover; the header gets a border after scrolling.
- Try: the "Ver productos" and WhatsApp buttons; a category tile; a product card's "+" (opens the cart drawer).
- Footer links "Preguntas frecuentes", "Medios de pago", "Envíos" jump to the FAQ.
- Mobile: the menu button opens the menu from the top; Escape or ✕ closes it.

Optional, the alternative hero: in `src/content/pages/home.yaml`, change the hero's `variant: "lifestyle"` to `variant: "producto"`, rebuild, and compare with `inicio-hero-alternativo-*.png`. Change it back after.

## 2. Tienda `/tienda/`

Compare with `tienda-desktop.png`, `tienda-mobile.png`.

- Category chips (all 13), the sort menu, the product grid (12 cards), "Ver más" (adds 12 more), the count.
- One category, e.g. `/tienda/proteinas/` and `/tienda/combos/`.

## 3. Producto

Compare with `producto-desktop.png`, `producto-mobile.png`. Four kinds of product:

- Flavors: `/producto/whey-protein/` — switch flavor chips (price and SKU follow), change quantity.
- One variant: `/producto/bloom/` — the variant name shows under the price.
- Options: `/producto/colagenos-hidrolizados/` — "Presentación" chips.
- Combo: `/producto/combo-adelgazante-y-drenaje-linfatico/` — "Incluye" list, no chips.

Try: "Agregar al carrito" (opens the drawer with the right flavor and quantity), "Pedir por WhatsApp" (opens a WhatsApp link: check the text, you need not send it), the related products at the bottom.

## 4. Cart drawer

Compare with `carrito-desktop.png`, `carrito-mobile.png` (on mobile it is a bottom sheet).

- Add 2–3 products. Check lines, the quantity stepper, ✕ remove, "Vaciar", the free-shipping bar (below and above $30), subtotal, shipping, total, the payment note.
- "Enviar pedido por WhatsApp": the link goes to **0986424406** (the test number) with the order text. Don't send unless you want to.

## 5. Contacto `/contacto/`

Compare with `contacto-desktop.png`, `contacto-mobile.png`. Contact cards, hours, the form (submit it empty: errors show; filled: a WhatsApp link), the map.

## 6. Nosotros `/nosotros/`

Compare with `nosotros-desktop.png`, `nosotros-mobile.png`. Story, values, brands.

## 7. 404

Open any wrong address, e.g. `/no-existe/`. Spanish copy, two buttons.

## 8. Dark pass

Turn dark mode on and look at Inicio, Tienda, one product, the cart, Contacto, Nosotros. Reload: the choice is kept.

## Already known (no need to report)

- No skip-to-content link; after "Ver más" focus stays on the button; closing the cart returns focus to the header cart button; an empty cart still shows "Te faltan $30…". The Reviewer is deciding which to fix before the demo.
- Product pages have one photo each: no thumbnails, no size chips, no zoom.
- The TikTok embed shows TikTok's own English labels.
- Content list (section 6c of the work plan): "Pfizer" brand chip, the AI hero photo, the second number in three Instagram screenshots (kept), the offers placeholder `09XXXXXXXX`, mixed title separators ("—" and "|"), "Medios de pago" and "Envíos" both go to the FAQ, "Ver bienestar" opens the whole shop, "Envío gratis desde $30" wraps on the product page, the product title is not italic and the add button has no cart icon (vs PNG), the cart line shows no size ("Chocolate · 4 lb"), no check after "¡Genial!", two products titled "Combo Chupapanza".

## How to send findings

One line each, in any order:

```
<page> · <1440 | 390 | dark> · <what you see> · <what you expect>  [content | look | bug]
```

Example: `Producto whey · 390 · the price wraps under the title · one line  [look]`

I sort them into tasks (look and bugs) and the content list (content), and tell you which I fix before 3.4a.
