# BioFitPro: design system (Step 1)

The live reference is the BioFitPro Design System artifact in Claude, with tokens, component previews and usage notes. This file summarizes it for the Astro build. Tokens are in `biofitpro-theme.css`. Paste that file over the `@import` + `@theme` + `.dark` part of `astro-njx-store-template/src/styles/global.css`, and keep the rest of global.css as it is.

## Direction
Keep the catalog's identity and give it a modern wellness-brand layout. From the catalog: sage and olive greens, white product plinths, the italic serif (now a softer one) and the pill and rounded-panel shapes. From vitanexa: the structure of an uppercase eyebrow above a short serif heading, numbered items, and card grids of 3–4. The site is in Spanish, prices are in USD, and orders go through WhatsApp.

## Color (light / dark)
| Token (`--color-…`) | Light | Dark | Use |
|---|---|---|---|
| `surface` | #f7f8f2 | #131a12 | Page background |
| `surface-sage` | #eaf0e1 | #1a2418 | Alternate section band |
| `surface-raised` | #ffffff | #1f2a1d | Cards, drawer, inputs |
| `plinth` / `plinth-deep` | #eef2e6 / #dfe8d3 | #263323 / #2e3d2a | Product-photo plinth and its floor |
| `surface-inverse` | #1e3318 | #0c120b | Footer, newsletter, combo band |
| `ink` / `ink-muted` | #1c2419 / #5b6656 | #eef2e8 / #a9b5a2 | Text |
| `on-inverse` / `on-inverse-muted` | #ffffff / #a9b5a2 | #eef2e8 / #a9b5a2 | Text on surface-inverse |
| `line` / `border-input` | #d8dfcd / #7f8f75 | #33402f / #7d8c74 | Dividers / control borders |
| **`primary`** | #477029 | #8db86a | Brand olive: main buttons, links, active chips, focus |
| `primary-hover` / `on-primary` | #3d6323 / #ffffff | #a3c985 / #10200a | |
| `primary-soft` | #dce6cf | #26361f | Tinted fills, selected options |
| **`sage`** (secondary) / `sage-light` | #658b49 / #c0ceb0 | #5e8244 / #3a4d33 | Catalog banner and page greens, large fills only |
| **`lime`** (accent) | #8ac125 | #9ed13a | Logo leaf, used as small sparks only, never as text |
| `leaf-deep` | #186f28 | #4f9a5b | Logo dark green |
| `whatsapp` / `on-whatsapp` | #25d366 / #0b3d1e | same | WhatsApp buttons only |
| `offer` / `on-offer` | #ff6300 / #1c2419 | #ff8a3d / #1c2419 | Oferta, Envío gratis, promo price |
| `success` / `success-soft` | #276b2b / #e3f1e2 | #86c98a / #1d3320 | |
| `error` / `error-soft` | #b3261e / #fbe4e2 | #f2b8b5 / #3b1c1a | |
| `cat-kids` / `-soft` | #fd7f21 / #f5f4a8 | | Vitaminas para Niños |
| `cat-fem` / `-soft` | #a8338f / #ebc1e0 | | Cuidado Femenino (catalog #d34fb9 darkened for white text) |
| `cat-masc` / `-soft` | #364292 / #b7c2ef | | Potencia Masculina |

Every text pair holds at least 4.5:1 in both themes. Two exceptions to watch: white text on `sage` is OK only at 24px and up, and text on `offer` or `lime` is always dark ink.

The template's own names (`paper`, `tile`, `ink`, `muted`, `line`, `pine`, `pine-deep`, `pine-soft`) are mapped to the new values, so existing components switch to the brand colors without edits.

## Type
- Headings: **Fraunces**, italic 500/600, 48pt optical size with the `SOFT` axis at 100 (rounded serifs). Use `font-heading`. It is self-hosted: copy the four files in `fonts/` (`Fraunces-Medium`, `-SemiBold`, `-MediumItalic`, `-SemiBoldItalic`, `.woff2`) into the Astro project's `public/fonts/`; `biofitpro-theme.css` declares them. Don't load Fraunces from Google Fonts with its default URL: it serves regular weight only and the browser fakes the italic.
- Body and UI: **Manrope**, 400–800, from Google Fonts. Use `font-body`. Link: `https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap`

| Style | Desktop | Mobile | Notes |
|---|---|---|---|
| display | 64/68 italic 500 | 40/44 | Home hero |
| h1 | 48/54 italic 500 | 34/40 | Page titles |
| h2 | 38/44 italic 500 | 30/36 | Section headings |
| h3 | 26/32 italic 600 | 22/28 | Card and goal titles |
| eyebrow | 12/16 Manrope 700, 0.16em, UPPERCASE | same | Above every h2, in `primary`, with a lime dot |
| body-lg | 18/28 | 17/26 | Intros |
| body | 16/26 | same | |
| small | 14/20 500 | same | Card meta, chips |
| caption | 12/16 500 | same | Disclaimer, badges |
| product-title | 17/22 Manrope 700 | 15/20 | Product name in cards |
| price / price-lg | 20/24 and 36/40 Manrope 800, tabular | 18 / 30 | `$45.00` |
| button | 15/20 700 | same | |

## Spacing, radii, shadows
- **Spacing:** the 4px scale (Tailwind default). Section padding-y is 96px on desktop and 64px on mobile. The site has one content container, the `page-container` utility in `src/styles/global.css`, used by the header, the footer and every page: the container is 1216px wide including its gutters (16px below the `sm` width of 640px, 24px from `sm` up), so the content is 1168px from `sm` up; it is centred. (The handoff design drew 1280px with 40px gutters; the built site uses this container.) Grid gap is 24px on desktop and 16px on mobile.
- **Radii:** `sm` 8 · `md` 12 (inputs) · `card` 24 · `plinth` 20 · `xl` 32 (section panels, banners) · `pill` 999 (buttons, chips, badges).
- **Shadows:**
  - `card`: resting cards.
  - `lift`: hover, drawer and sticky header.
  - `packshot`: floor under a cut-out photo.
  - `focus`: the focus ring, a 2px ground gap plus a 2px `primary` ring, on every control.

## Components
These are the reference classes in the design system's `bundle.css` (prefix `bf-`). Rebuild them with Tailwind utilities in Astro components.

- **Buttons** are pills: 48px tall (40px small, 56px large), with 24px side padding and 15px/700 labels.
  - Primary: `primary` fill.
  - Secondary: `primary` outline.
  - Ghost: text only, for "Ver todo →".
  - WhatsApp: `whatsapp` fill, `on-whatsapp` text and a chat icon.
  - Inverse: white, for dark bands.
- **Section heading:** eyebrow (an optional number such as "01" plus a label), then h2 (one `<em>` word in `primary`), then a lead in `ink-muted`.
- **Product card:**
  - `surface-raised` at `radius-card` with an 8px inset.
  - A square `plinth` holds the transparent `.webp` at 78% max, with a floor ellipse and a drop shadow.
  - Below the plinth: brand (uppercase, muted), title, meta (size · servings, or a combo's contents), optional flavor tags, then the price and a round 44px add button.
  - Badges sit top-left.
  - Hover: `shadow-lift`, a 2px lift and the image scaled 4%.
- **Category chip:** a 40px pill with a `border-input` outline and a category color dot. The active chip has a `primary` fill.
- **Badges:** 24px uppercase pills.
  - Nuevo: lime.
  - Oferta: offer.
  - Envío gratis: white with an orange dot.
  - Combo: primary.
  - Agotado: muted.
- **Price:** `$45.00` in Manrope 800 tabular. Promo pill "3 x $50.00" on `offer`. The catalog's green price pill is for hero and combo promos only.
- **Inputs:**
  - Text, select and textarea: 48px, `radius-md`, 1.5px `border-input`. Focus turns the border `primary` and adds the focus ring. Errors use `error` with a message.
  - Option pills for flavor and size; the selected one gets a `primary-soft` fill.
  - Quantity stepper as a pill.
  - Newsletter: the email field and button inside one pill.
- **Benefit list:** a 24px `primary-soft` circle with a check, then the text.

## Content rules
- Spanish only, `tú` form. Sentence case, with UPPERCASE only in eyebrows and badges.
- Buttons start with a verb.
- Product data comes exactly from `products.json`.
- No emoji in the UI.
- Footer disclaimer: "Estos productos no son medicamentos ni reemplazan una alimentación equilibrada. Consulta a tu médico."

## Open items
- A **transparent or vector logo** is needed for the header and the dark footer. Right now there is only `logo.jpg` on white.
- WhatsApp number, address and hours for the contact blocks (the Instagram shows 0963744467; to be confirmed). Dev rule: use test number 593986424406 in development; the real one only in production (BUILD-BRIEF.md section 7).
