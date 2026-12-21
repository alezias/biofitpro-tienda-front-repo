# Business profile in one place

2026-12-21. Owner-approved (task 21.13a); the Architect settled the doubts. Goal: changing the phone number, the address or the hours takes one edit, in one settings file.

## 1. Where each fact lives (after the task)

| Fact | Single source | Read by |
| --- | --- | --- |
| Store name | `src/content/settings/site.yaml` `name` (placeholder `{store}`) | all copy |
| Business phone | `store.yaml` `phone` (required) | the Teléfono card (`tel:` link and displayed number), the footer if it shows a phone, the structured data `telephone` |
| WhatsApp order number | `whatsapp.yaml` `phone` (optional); empty or missing means the store's phone | the WhatsApp card, `wa.me` links, the cart, the order messages |
| Address, city, locality, country code, hours, social links, map | `store.yaml` | contact cards, "Cómo llegar", structured data, social cards |
| City in prose | placeholder `{city}` (`store.city`, the city line as the site shows it, "Quito, Ecuador"; built this way because `locality` does not change what the site shows and would drop ", Ecuador" from the copy) | `site.yaml` description and share-image alt, `contacts.yaml` description and map fallback |
| Web app manifest | generated from `site` and `store` settings | the browser's install prompt |

The delivery promises ("Mismo día en Quito") stay as prose: they are a delivery policy, not the address.

## 2. Decisions

1. **The fallback lives in the settings layer.** A pure function `resolveWhatsAppPhone(whatsapp, store)` in `src/lib/settings`, with a unit test; `getWhatsApp()` calls it. `browser-config.ts` does not read the collection (the layout passes `getWhatsApp()` to `whatsappForBrowser()`), so `src/lib/checkout/**` stays untouched and the reserved-file rule does not apply. If a builder finds it must edit a checkout file, it stops and asks.
2. **Use the right number in the right place.** The layout's JSON-LD `telephone` and the Teléfono card use `store.phone` (the business number); the WhatsApp card, `wa.me` links and the cart use the resolved WhatsApp number.
3. **Schema.** `store.phone` is required and reuses `phoneSchema` exactly: digits only, 8 to 15, country code first. No `+`, no spaces; `formatPhoneDisplay` handles display. `whatsapp.phone` is optional (empty string or missing both mean "use the store's"); the existing format rule applies when set. `missingPhoneMessage` stays as it is.
4. **Help text, both languages.** On `store.phone`: "Also receives the WhatsApp orders, unless the WhatsApp settings name another number." (Without it an editor who changes the public phone silently reroutes orders.) On `whatsapp.phone`: "Leave empty to use the store's phone." Store field help also says address, city, locality and `mapEmbedUrl` move together.
5. **Manifest.** `src/pages/site.webmanifest.ts` with a prerendered `GET`; the build writes a static `dist/site.webmanifest`. `public/site.webmanifest` is deleted in the same commit (a public file and a route on one path collide). `short_name` is 12 characters or fewer; the description uses `{city}`. Verify the content type with `curl -I` after deploy; add a `_headers` rule only if that fails. A test parses the endpoint output and compares it with the settings.
6. **Guard test.** Read from the YAML at test time: `store.phone` and `whatsapp.phone` (if set) in three forms each (digits, `formatPhoneDisplay` output, `+<digits>`), `store.address`, each hours string, `mapEmbedUrl`, the social URLs; skip values under 6 characters; do not guard city or locality. Scan `src/**` and `public/**` text files (`.ts .astro .mjs .json .webmanifest .txt .svg`); exclude `src/content/**`, `*.test.ts`, `test/**`, `**/test/fixtures/**`. No allowlist for `src/lib/settings`: error messages must not carry the values. The existing scan that allows only the test number in the repo now covers `store.yaml` too.
7. **e2e support.** `test/e2e/support/content.ts` imports the resolver (no copy), so the cart spec still sees `wa.me/593986424406` and still aborts the request.
8. **Migration.** The test number `593986424406` moves to `store.phone`; `whatsapp.phone` becomes `""`. No other number enters the repo. At go-live the owner sets `store.phone` only.
9. **CMS.** Section 7 of the CMS spec gets a row for the field move; the bundle rebuild is folded into the single pending rebuild (`viewAllBaseLabel`, `locality`, `countryCode`, `phone`).
10. **Docs.** `docs/content-model.md` gets a "to change X, edit Y" table.

## 3. Builder

High (Sonnet 5.5): a wrong fallback reroutes orders or breaks the test-number rule, and the task touches the schemas, the e2e support and the routing of orders. The Lead may merge it (no reserved files).
