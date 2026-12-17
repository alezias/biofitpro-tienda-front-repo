# Decisions

The decisions that shape BioFitPro EC, each with its reason. A code comment may cite one as `D<n>` (`npm run check:comments` allows a label only when its number is an entry of this list). Add an entry when a choice would surprise a new reader; never renumber.

1. **Built from DevTemplate.** The development environment (quality gates, CI, hooks, agent roles, docs layout) comes from DevTemplate, recorded in `.devtemplate.json`. Template-owned files are updated from the template, not edited here; a fix to one goes back to the template first.

2. **Catalog fields are optional additions.** The product schema gains `brand`, `size`, `servings`, `benefits`, `includes`, `isCombo`, `promo`, `featured`, `freeShipping` and `variantKind`; the category schema gains `accent` and `icon`. Each one is optional or has a default, so every existing product file, demo or real, stays valid, and no importer has to supply them. Why: the Phase 1 pages need these fields, but a required field would fail every product that does not carry it yet, including all Shopify products, which never set them. Approved by the user on 2026-12-17.

4. **Settings reach the browser only as `data-*`.** This is a convention, not a lint rule: client scripts never import a settings JSON. The layout writes the browser's part of the parsed settings into a `data-*` attribute, and the script reads it. The page then shows the values the build parsed, and no script keeps a copy that can drift.

5. **`store.json` holds the store's data; the WhatsApp number lives only in `whatsapp.json`.** The store's data (address, hours, social links, free-shipping threshold, card surcharge, health notice, map) is in `store.json`. The WhatsApp number is in `whatsapp.json` under `phone`, and no other file repeats it. This deviates from the brief, as the user decided on 2026-12-16.

11. **One WhatsApp number in the repo: the test number.** `phone` in `whatsapp.json` is `593986424406`, the only WhatsApp number in the repo, as the user decided on 2026-12-17. The page shows it as `0986424406` through `formatPhoneDisplay`. The schema accepts any 8 to 15 digits, so a change of number is one edit to `phone`.
