# Performance fixes and policies

2026-12-20. Decided by the Architect with the Lead; owner-approved. Part A is built now (task 21.8a). Part B is recorded only and built when its trigger happens.

## 1. Baseline (live, 2026-12-20)

PageSpeed Insights: performance 98, accessibility 100, best practices 100, SEO 100; LCP 1.7 s. DebugBear: 13 requests, 146 KB; the hero webp (53 KB) is the LCP element. Findings: the Google Fonts stylesheet for Manrope is render-blocking (304 ms) and costs two connections; `pages.*.css` (15 KB) is render-blocking; the Cloudflare Web Analytics beacon (10 KB) is injected at the edge; static files have a short cache lifetime.

## 2. Part A: built now (task 21.8a, Standard builder)

1. **Self-host Manrope.** One variable woff2 (wght 400 to 800) in `public/fonts/`, `@font-face` in `src/styles/global.css` with `font-display: swap`. Latin subset only (U+0000-00FF, U+2013-2014, U+2018-201E, U+2022, U+2026, U+20AC): Latin-1 already holds á é í ó ú ü ñ ¿ ¡, so latin-ext is dead weight. Preload it (navigation and hero copy use it). Remove the two Google preconnects and the stylesheet link from `src/layouts/Layout.astro`. Keep the Fraunces italic preload only if LCP does not get worse: measure both, and if LCP regresses drop the Fraunces preload first. Add one `OFL.txt` covering both families (the licence must ship with the fonts; none exists today). Only if CLS moves: a fallback `@font-face` with `size-adjust` and `ascent-override`.
2. **Inline the page CSS.** `build.inlineStylesheets: "always"` in `astro.config.*`. Cost: the CSS is no longer cached between pages. Gate: report the HTML transfer size before and after (brotli) and FCP/LCP on mobile; if the 15 KB is the compressed size and FCP does not improve, fall back to `"auto"`.
3. **Cache headers.** `public/_headers` (Workers static assets read it from the assets directory; verify with `curl -I` on the deploy). `/_astro/*`: `public, max-age=31536000, immutable` (hashed names). `/fonts/*`: `public, max-age=2592000` (30 days; not immutable, the names have no hash). HTML: `public, max-age=0, must-revalidate`, written explicitly so nobody "optimises" it later: CMS publishes go live on `main` at once, and the ETag keeps revalidation cheap. No security headers in this task (a CSP clashes with the analytics adapters and is its own task).
4. **Same-origin guard.** Extend `test/e2e/analytics-off.spec.ts`: on the default build every request is same-origin (the `wa.me` request is already aborted by the cart spec; nothing else third-party). No new dist scan. No test can see the Cloudflare beacon (injected at the edge): it is on the live check list (view-source on production, look for `static.cloudflareinsights.com`) and its dashboard switch (Workers, Web Analytics) is an owner item.

Acceptance: before/after numbers in the PR (HTML bytes, request count, page weight, FCP/LCP), `curl -I` of the headers on the deployed preview or production, a mobile PageSpeed run after merge.

## 3. Part B: recorded only (build when the trigger happens)

| Rule | Trigger | Notes |
| --- | --- | --- |
| Alt required on content images (hard schema rule) + guard test forbidding raw `<img>` for content | Before the first editor uploads an image in the CMS (next after the CMS connection) | `alt` is `z.string().default('')` today: the task backfills the existing alts first or the build goes red. Guard allowlist: the remote-URL fallbacks in `ProductCard`, `ProductGallery` and `AboutStory` (the Shopify branch), and the client templates `SearchBody` and `cart-view`. |
| `astro:assets` `widths`/`sizes` defaults + test that only the LCP image is eager (plus the hero composition) | When real photos replace the current ones | The HeroProducto packshots are all eager on purpose: one stacked composition. Everything else lazy; only the LCP image has `fetchpriority="high"`. |
| Page-weight budget (HTML, CSS, JS and image bytes per page, measured on `dist`) | From the start, inside the existing fast job (no new job: Actions allowance) | Report-only until the owner sets numbers, then it fails the build. Source bytes say little because `astro:assets` re-encodes. |
| Image dimension and aspect warnings | With the first real photos | Warnings only (build log and CI report; editors never see them, the Lead reads them): width below 2x the slot, aspect ratio far off the slot's. |
| Lighthouse CI | Not scheduled | Trigger: the Actions allowance is no longer tight AND a regression reached production unnoticed once. Until then, a manual PageSpeed run after each wave. |

### CMS boundary

With `buildCheck: 'always'` the CMS builds before it pushes, so a schema failure blocks the publish in the CMS and does not land as a red `main`. A hard schema rule is therefore not a production incident, provided it is deterministic and passes the same way in the CMS build and in CI.

- **Hard (schema, also shown as required in the CMS form):** alt non-empty on content images; the image file exists and is a supported format (`image()` already checks it).
- **Warnings:** dimensions and aspect ratio (above).
- **Not in the schema:** output byte budgets (measured on `dist` in CI) and source file size (`image()` does not expose it). Open question for the CMS team: an upload size cap in the media picker, around 8 MB.
