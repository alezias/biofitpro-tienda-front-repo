# Theming

Every color, font, radius and shadow the site shows is a token in one file, `src/styles/global.css`. Page code (`src/components`, `src/layouts`, `src/pages`) uses the tokens through Tailwind utilities such as `bg-primary` or `text-ink`, and never a color literal. A test fails on one (`src/lib/ui/color-literals.test.ts`), so a rebrand changes one file and the pages follow.

## Where each value lives

| Value | Where it lives | How page code uses it |
| --- | --- | --- |
| Colors, light | `@theme` block of `src/styles/global.css`, names `--color-*` | Utilities: `bg-primary`, `text-ink`, `border-line` |
| Colors, dark | `.dark` block of the same file, the same names with dark values | The same utilities. The `dark` class on `<html>` switches them |
| Radii | `--radius-*` in `@theme` | `rounded-card`, `rounded-pill` |
| Shadows | `--shadow-*` in `@theme`, remapped in `.dark` | `shadow-card`, `shadow-focus` |
| Outline shadows | `--drop-shadow-*` in `@theme` (`packshot`: the shadow under a cut-out product photo) | `drop-shadow-packshot` |
| Type scale | `--text-*` (size and line height) in `@theme` | `text-h1`, `text-eyebrow` |
| Fonts, names | `--font-heading` (Fraunces), `--font-body` (Manrope) in `@theme` | `font-heading`, `font-body`, `font-display` |
| Fraunces files | `public/fonts/` (four woff2), declared by `@font-face` in `global.css` | Heading font, self-hosted |
| Manrope | Google Fonts `<link>` and the preconnect in `src/layouts/Layout.astro` | Body font |
| Logo | `src/assets/site/logo.png`, imported by `src/components/site/Header.astro` and `NavDrawer.astro` | Image with a fixed size of 68 by 52 |
| Favicon | `public/favicon.svg`, its own hex colors inside the file | Not a token; edit the file |
| Brand name and titles | `src/content/settings/site.yaml` (`name`, `defaultTitle`, `defaultDescription`) | `getSettings('site')` in `src/lib/settings`; other copy names the store with the placeholder `{store}` |
| Category accents | `--color-cat-<accent>` and `--color-cat-<accent>-soft`, in both blocks | The category field `accent`: `default`, `kids`, `fem` or `masc` |
| Category icons | `ICON_NAMES` in `src/lib/commerce/icons.ts`; the drawings in `src/components/icons/icon-paths.ts` | The category field `icon` |
| Reveal pre-hide | `REVEAL_PREHIDE_SCRIPT` in `src/lib/ui/reveal.ts` (inline in the head of `src/layouts/Layout.astro`); the `js-reveal` rules in `src/styles/global.css` | `js-reveal` on `<html>`, set only when scripting runs, motion is allowed and `IntersectionObserver` exists; it hides the reveal targets from the first paint, and the reveal script (or a 3 s timer) removes it; `@media print` shows every target |
| Dark switch | `THEME_KEY` in `src/lib/ui/theme.ts`; the script in the head of `src/layouts/Layout.astro` | `dark` on `<html>`, read from localStorage before the first paint |

The source of the BioFitPro look is `docs/handoff/design-system/biofitpro-theme.css`. The `@theme` and `.dark` blocks of `global.css` hold the same values in a different format, plus one rule: `.dark img` dims images slightly.

### Names that the components use

Some names in `@theme` are template names, re-pointed to the brand: `--color-paper`, `--color-tile`, `--color-muted`, `--color-pine`, `--color-pine-deep` and `--color-pine-soft`. Components use them (for example `bg-paper`, `bg-tile`, `text-muted`), so keep them and point them at the right brand values in both blocks.

## Dark theme

`.dark` re-maps the same token names, so each light token needs a dark value. A visitor picks the theme; the operating system's setting is not read. `Layout.astro` restores the choice before the page paints, and `src/lib/ui/theme.ts` does the same read for the toggle, so the two must change together. The logo is dark on a transparent background, so in dark mode `global.css` gives it a light halo: the `.dark img[data-logo]` rule dims it like other images and adds a soft drop shadow in `--color-on-inverse`. The `data-logo` attribute is on the logo in `Header.astro` and `NavDrawer.astro`.

## Layout and motion

- **Container.** The `page-container` utility in `global.css` is the one content width: centred, at most `--container-page` (1216 px), with the `px-4` gutter (16 px) below the `sm` width and `px-6` (24 px) from it. The header, the footer, every section and every page use it. `page-bleed` is for an element inside it that must reach the screen edges, such as a row that scrolls sideways or a bar fixed to the bottom; it keeps its content on the same gutter.
- **Focus.** One base rule in `global.css` gives links, buttons, `summary`, `[role="button"]`, inputs, selects and textareas the `--shadow-focus` ring on keyboard focus only. A component's own focus utility still wins. Under forced colors the shadow is not drawn, so a 2 px outline takes its place.
- **Reveals.** Mark an element with `data-reveal`, or a list with `data-reveal-group`, so each direct child fades up on its own (`src/lib/ui/reveal.ts`). `Layout.astro` sets `data-motion` on `<main>` from its `motion` prop: `calm` (the default, for product pages: 14 px over 500 ms), `rich` (copy pages: 28 px over 700 ms) or `quick` (the Tienda pages: a 250 ms fade with no movement). Elements on screen at load reveal in a 70 ms sequence, up to five steps; elements already above the screen show at once.
- **Tienda pages: only the grid reveals.** `/tienda/`, `/tienda/<categoria>/` and `/tienda/combos/` use `motion="quick"` and mark nothing but the product grid (`data-listing-grid`) with `data-reveal`. The breadcrumb, the header row, the chips, the sort row and the result count are in the markup at first paint, so hopping between categories does not replay an entrance. Keep it so: a new block above the grid takes no `data-reveal` or `data-reveal-group`. The sort menu is rendered in place and the search field is rendered `invisible`, so neither moves the page when the script wires them; a `<noscript>` rule in `ProductListing.astro` hides both when scripts are off. `src/lib/ui/tienda-motion.test.ts` checks these rules.
- **Prefetch.** `astro.config.mjs` turns prefetch on with `prefetchAll: false`: a link is prefetched only when it carries `data-astro-prefetch`. The category chips, the header menu and the product cards use `hover`; the links in the menu drawer use `viewport`, so they load when the drawer opens. On a screen with no hover (`src/lib/ui/touch-prefetch.ts`) the chips are prefetched as they scroll into view, the ones on screen only. WhatsApp, cart and other external links never carry the attribute, and Astro skips other origins, and data-saver and slow connections. Do not add `ClientRouter` or view transitions: they re-run the cart, menu and search scripts on every page.
- **Fail-safes.** The head script sets the `js-reveal` flag only when scripting runs, motion is allowed and `IntersectionObserver` exists, and removes it after 3 s, so content never stays hidden. Reduced motion and print show every element.
- **Tokens only.** Components take color, radius, shadow and type from the tokens, never a color literal; `src/lib/ui/color-literals.test.ts` enforces it.

## Category accents and icons

## Category accents and icons

- The accent is a content field. Its values are fixed by the schema (`src/lib/commerce/schema.ts`): `default`, `kids`, `fem`, `masc`. Each accent has a color token pair: `--color-cat-kids` and `-soft`, and so on. `CategoryChip.astro` and `CategoryTiles.astro` map the accent to the tokens.
- The icon is a content field too. Its values are the names in `ICON_NAMES` (`src/lib/commerce/icons.ts`): dumbbell, bolt, flame, curves, capsule, heart, shield, smile and leaf. `leaf` is the default. Each name has a drawing in `src/components/icons/icon-paths.ts`; `icon-paths.test.ts` fails when a name has none.

## Rebrand for another client

1. **Palette.** In `src/styles/global.css`, change the values of the `--color-*` tokens in the `@theme` block and in the `.dark` block. Keep the names: components use them. Also update the template-name aliases listed above. `--shadow-focus` holds no literal colors: it is a 2 px gap of `--color-focus-gap` and a 4 px ring of `--color-primary`, so it follows the primary. Set `--color-focus-gap` in each block to the color the ring sits on (white in light, the page color in dark). A new color needs a token here first, then its utility.
2. **Fonts.** Put the new font files in `public/fonts/`. Update the `@font-face` rules and `--font-heading` / `--font-body`. If the body font comes from Google Fonts, change the family in the `<link>` in `src/layouts/Layout.astro`, and the preload there if the heading font changes.
3. **Logo and favicon.** Replace `src/assets/site/logo.png`, or change the two `Image` imports (`Header.astro`, `NavDrawer.astro`). Keep the size (68 by 52) or change the `width` and `height` in those two components. Keep `data-logo` on the image so the dark-mode halo applies, and adjust `.dark img[data-logo]` in `global.css` if the new logo needs a different one. Edit the colors inside `public/favicon.svg` by hand.
4. **Name and titles.** Change `name`, `defaultTitle` and `defaultDescription` in `src/content/settings/site.yaml`. The footer's brand line shows `name`. Page titles, `metaSuffix` (`product.yaml`, `collection.yaml`), the footer's `legalLine` and the header's `aria.logo` name the store with `{store}`, so they follow. The name is still written out in prose and messages, so change them too:
   - `src/content/settings/whatsapp.yaml`: the message templates ("¡Hola BioFitPro!").
   - `src/content/pages`: the `about.yaml` paragraphs, the `contacts.yaml` WhatsApp prefill and map title, and the WhatsApp messages in `home.yaml` (`askMessage`, `orderTemplate`). See [content-model.md](content-model.md).
5. **Category accents and icons.** Set the `--color-cat-*` values in both blocks. To rename an accent or an icon, change the enum in `src/lib/commerce/schema.ts` and the type or list it comes from, then the content files that use it. Keep the names where you can.
6. **Check.** Run `npx vitest run src/lib/ui/color-literals.test.ts` (no color literal outside the theme), then `npm run build`. Look at the home page and one product page at 390 and 1440 pixels, in light and dark.

## What the guard does not cover

- It scans `src/components`, `src/layouts` and `src/pages`, the `.astro`, `.ts`, `.tsx`, `.js`, `.mjs` and `.css` files in them. It does not scan `src/styles`, `src/data`, `src/content` or `public/`, so the favicon is outside it.
- It catches hex colors of 3, 4, 6 or 8 digits, the functions `rgb(`, `rgba(`, `hsl(`, `hsla(`, `hwb(`, `lab(`, `lch(`, `oklab(`, `oklch(`, `color(` and `color-mix(` (also with a space before the parenthesis, or after an underscore or hyphen, as in `drop-shadow-[0_2px_rgba(…)]`), and `[#…]` arbitrary values. It does not catch named colors such as `white` or `black`, or `bg-white`. Tailwind's default palette (`bg-red-500`, `text-gray-700`) is not guarded either, because Tailwind still provides it next to the theme's colors. Use the theme tokens for brand colors.
- It reads text, so a comment that contains a color literal fails it too, and so does visible copy with a `#` followed by 3, 4, 6 or 8 hex digits, such as the order number `#1234`.
