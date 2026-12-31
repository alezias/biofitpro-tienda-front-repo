# Catalog sources and checkouts

The catalog is the files in `src/content/`, or a **source** kept somewhere else and fetched at build time. An order goes to WhatsApp, or to a **hosted checkout** on a provider's own site. The rest of the code knows only those two things, and each is registered in one place:

| What | Registered in | Contract |
| --- | --- | --- |
| Catalog source (build) | `src/lib/commerce/sources.ts` | `RemoteSource` in `src/lib/commerce/source.ts` |
| Hosted checkout (browser) | `src/lib/ui/hosted-checkouts.ts` | `CheckoutUrl`: takes the cart's lines, gives the address to pay at |

Shopify is one of each. All of it is in `src/lib/shopify/`: the source (`source.ts`), the loader (`loader.ts`), the API client (`api.ts`), the checkout (`checkout.ts`), its environment variables (`env.ts`), and its tests, with their fixtures and the fixture build (`test/`). The dependency rule `shopify-is-removable` refuses an import of that folder from anywhere but the two registration files.

## Remove Shopify

1. Delete the folder `src/lib/shopify/`.
2. In `src/lib/commerce/sources.ts`, delete the line `import { shopifySource } from '../shopify/source';` and empty the list: `export const REMOTE_SOURCES: readonly RemoteSource[] = [];`
3. In `src/lib/ui/hosted-checkouts.ts`, delete the line that starts with `['shopify',` and join the brackets left: `export const HOSTED_CHECKOUTS = new Map<string, () => Promise<CheckoutUrl>>([]);`
4. In `package.json`, delete the script `test:shopify`.
5. Where the store is built, remove the variables `PUBLIC_SHOPIFY_DOMAIN`, `PUBLIC_SHOPIFY_STOREFRONT_TOKEN` and `SHOPIFY_STOREFRONT_ENDPOINT`, and any line of `.env.example` that names them. A `COMMERCE_PROVIDER=shopify` left behind now means the files of the repository; `CHECKOUT_PROVIDER=shopify` fails the build.
6. In [README.md](../README.md), take Shopify out of the variables table and of "Switch the providers".

Then `npm run build` and `npm run check -- --fast` pass.

What may stay, because it does no harm:

- The dependency rules in `tooling/dependency-cruiser/dependency-cruiser.cjs` that name the folder match nothing.
- The product fields `descriptionHtml` and `price` in `src/lib/commerce/schema.ts`: only a source that asks for them gets them. Their help texts name Shopify, as do the rows of [content-model.md](content-model.md).
- The skip of Shopify's `frontpage` collection in `src/lib/catalog/search.ts`.

## Add another source

1. Make a folder `src/lib/<name>/`.
2. In it, export a `RemoteSource`:
   - `name`: the value of `COMMERCE_PROVIDER` that picks it.
   - `loader(kind)`: an [Astro content loader](https://docs.astro.build/en/reference/content-loader-reference/) for `products` and `categories`. The entry id is the handle, which becomes the page address; the data follows `src/lib/commerce/schema.ts`. Every SKU is required and unique.
   - `schema()`: the picture type, the category links, and whether the price (`priceSource: 'stored'`) and an HTML description (`htmlDescription: true`) come from the source.
   - `skuRules`: `{ format: false }` keeps the source's own SKUs.
   - `checkout`: only if it has its own checkout.
3. Add it to `REMOTE_SOURCES`.
4. For a hosted checkout, export a `CheckoutUrl` from a module of the folder that the browser can run, and add it to `HOSTED_CHECKOUTS` under the name in `checkout.name`. Its code reaches only a page that uses it.
5. Read environment variables inside the folder (`src/lib/commerce/process-env.ts` helps in plain Node). The browser sees only names that start with `PUBLIC_`, so nothing secret goes there.
6. Copy the dependency rule `shopify-is-removable` for the folder, and add its build-only modules to `browser-safe`.

The text of the site links to categories and products by handle (`src/content/`), so with another catalog those links must name its handles. The build names each one that leads nowhere.
