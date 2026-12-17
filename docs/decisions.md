# Decisions

The decisions that shape BioFitPro EC, each with its reason. A code comment may cite one as `D<n>` (`npm run check:comments` allows a label only when its number is an entry of this list). Add an entry when a choice would surprise a new reader; never renumber.

1. **Built from DevTemplate.** The development environment (quality gates, CI, hooks, agent roles, docs layout) comes from DevTemplate, recorded in `.devtemplate.json`. Template-owned files are updated from the template, not edited here; a fix to one goes back to the template first.
2. **Catalog fields are optional additions.** The product schema gains `brand`, `size`, `servings`, `benefits`, `includes`, `isCombo`, `promo`, `featured`, `freeShipping` and `variantKind`; the category schema gains `accent` and `icon`. Each one is optional or has a default, so every existing product file, demo or real, stays valid, and no importer has to supply them. Why: the Phase 1 pages need these fields, but a required field would fail every product that does not carry it yet, including all Shopify products, which never set them. Approved by the user on 2026-12-17.
