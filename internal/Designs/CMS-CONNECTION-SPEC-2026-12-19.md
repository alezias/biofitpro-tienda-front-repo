# BioFitPro on AnangkeCMS: connection spec for the CMS team

2026-12-19, Architect of the BioFitPro storefront. For the AnangkeCMS team to prepare before the connection on 2026-12-20. The storefront team changes nothing in the AnangkeCMS repo; everything in sections 3 to 5 is the CMS team's to write and check. Section 7 lists what changes on the storefront side, so the CMS team knows what to expect.

## 1. The site

| Item | Value |
| --- | --- |
| Repository | `git@github.com:alezias/biofitpro-tienda-front-repo.git`, branch `main`, site at the repo root (`siteDir` `.`) |
| Astro | `^7.3.3` in `package.json` (7.5.2 installed), inside the CMS range `>=7.3.1 <8.0.0` |
| Node | `engines.node` `>=26`; `"type": "module"` |
| Runtime packages | `astro`, `@tailwindcss/vite`, `tailwindcss`, `nanostores`, `@nanostores/persistent`. The workspace must resolve all of them: run `npm run site:deps -- <site folder>` (the last two are likely missing from the workspace). `astro.config.mjs` imports only `@tailwindcss/vite` and `astro/config`. |
| Deploy | Cloudflare builds and deploys **production on every push to `main`**. Other branches get preview deploys. |
| Branch protection | None (private repo on the free plan), so a CMS publish to `main` is accepted and goes live within minutes. |

## 2. Collections

All four load through `astro:content` with glob loaders (`src/content.config.ts`).

| Collection | Folder | Files | Root shape | Body |
| --- | --- | --- | --- | --- |
| `products` | `src/content/products` | 108 `.md` | object (frontmatter); the glob loader is wrapped by a SKU check (`withSkuCheck`), still a glob underneath (smoke-tested in the storefront's task 4.4a) | shown (the product description) |
| `categories` | `src/content/categories` | 13 `.yaml` | object | none (YAML) |
| `pages` | `src/content/pages` | 7 `.yaml` (`about`, `collection`, `contacts`, `home`, `not-found`, `product`, `search`) | discriminated union on `template` | none |
| `settings` | `src/content/settings` | 10 `.yaml` (11 after the analytics task: `analytics`) | discriminated union on `kind` | none |

- `home.yaml` holds `sections`: an array of a discriminated union (9 section types, each with `hidden` and `anchor`). It was smoke-tested in 4.4a; check it again (add, hide, reorder a section).
- Every field has a `.describe()` text, and a storefront test enforces it. Many describe placeholders such as `{store}`, `{ref}`, `{qty}`, `{name}` that the code fills: the editor should show the description as the field's help text, so editors keep the placeholders.
- Build-time data: only `src/data/settings/sku.json`, read by `content.config.ts`.

## 3. Preview site config (`preview-render-server/sites/biofitpro.config.ts`)

Today's file (from the smoke run) is right for `body` and `buildTimeFields`. Add `reload`, check the pages in section 6 and add any that misbehave.

```ts
import type { SiteConfig } from '../src/types.ts';

export default {
  root: '../../sample-site',
  regions: {},
  body: { products: 'shown', pages: 'hidden', categories: 'hidden' },
  buildTimeFields: {
    'data:src/data/settings/sku.json': ['*'],
  },
  // Pages whose scripts build their DOM: the search results page renders its results from the search index in the
  // browser. Add '/tienda/' and the category pages if the listing check in section 6 fails.
  reload: ['/buscar/'],
  port: 4401,
} satisfies SiteConfig;
```

- `uiHints`, if the hint keys can reach the branches of a union-root collection: a `textarea` for the multi-line WhatsApp templates in the `whatsapp` settings document and for the long copy fields of `home` and `about`. If hints cannot address union branches yet, skip them for the first run and tell us.
- `readOnlyCollections`: none.

## 4. `cms.config.ts` (machine-local)

```ts
export default {
  site: 'biofitpro',
  remote: 'git@github.com:alezias/biofitpro-tienda-front-repo.git',
  branch: 'main', // the owner's decision: publish straight to production
  previewSiteConfig: 'preview-render-server/sites/biofitpro.config.ts',
  origins: {
    cms: 'http://cms.localhost:4400',
    preview: 'http://preview.localhost:4401',
  },
  publish: { buildCheck: 'always' },
  collections: {
    products: { label: 'Productos', newEntryFormat: 'md', permalink: '/producto/{id}/' },
    categories: { label: 'Categorías', newEntryFormat: 'yaml', permalink: '/tienda/{id}/' },
    pages: { label: 'Páginas', newEntryFormat: 'yaml' },
    settings: { label: 'Ajustes', newEntryFormat: 'yaml' },
  },
  git: { author: 'BioFitPro CMS <cms@localhost>' },
};
```

- **`branch`:** `main` from the first run (owner, 2026-12-20). Every publish goes live, so run checks 1 to 6 of section 6 in the preview before the first publish, and make the first publish a small, harmless edit.
- **`buildCheck: 'always'`:** every publish to `main` goes live, and the storefront's schemas refuse bad content at build (for example a product with a stray `price`, a duplicate section anchor, a placeholder in the wrong field). The build must fail before the push, not on Cloudflare.
- **Permalinks:** a product id is its file name (the handle), so `/producto/{id}/` and `/tienda/{id}/` are right; trailing slash included. The combos category is `/tienda/combos/`, which the same pattern gives. The pages have one fixed route each (`home` is `/`, `about` is `/nosotros/`, `contacts` is `/contacto/`, `search` is `/buscar/`); they cannot share one permalink pattern, so leave it out.
- **`media.folder`:** keep the default `src/assets/uploads`. Product photos today are in `src/assets/products/` and a product's frontmatter lists them as `images: - src: "../../assets/products/<handle>.webp"` (Astro `image()`). Check that a photo uploaded on a product form writes a relative path that `image()` accepts, and the build passes.
- **Commit messages:** if the CMS lets the message be set, start it with `content:` so the storefront history tells CMS commits apart.

## 5. The preview build's environment

- No `.env` is needed: the defaults give the content catalog (`COMMERCE_PROVIDER` unset), WhatsApp checkout and the placeholder site address. Keep it that way.
- **Never set `ANALYTICS=on`** in the CMS build (from the storefront's analytics task): the preview must never send data to Google, Meta or TikTok.
- **`CMS_LANGUAGE`** (after storefront task 21.1a): `es` (default) gives Spanish field labels and help, `en` gives English help and the CMS's default labels. Set it in the preview build's environment; change it and rebuild the bundle to switch.
- **WhatsApp:** the repo holds only the test number. Never send an order or contact message from the preview while testing; opening `wa.me` links is fine, sending is not.

## 6. Checks before the first publish

1. First build passes; `npm run doctor` passes.
2. Products: edit a title, a price of a variant and the description of one product; the preview patches the product page. Upload a photo (section 4). Create a product, then delete it.
3. Categories: edit a title; the category page and the shop chips show it.
4. Pages: in `home`, add, hide and reorder a section; edit a FAQ entry. Edit `about` copy.
5. Settings: edit a header label (patched), a cart label (shown after "Reload preview", because the cart drawer builds its rows in a script: tell editors so), a WhatsApp template keeping its placeholders.
6. Pages with scripts after a patch: `/buscar/?q=proteina` (reload mode); `/tienda/` and a category page (the listing shows 12 cards and pages the rest in the browser: after a patch all cards may show until a reload; if so, add both to `reload`); Inicio (sections with the fade-up reveal must stay visible after a patch; the TikTok card must not break).
7. First publish to `main`: one small edit, one commit; the build check passes, the storefront's CI passes, and the Cloudflare production deploy shows the edit. If the deploy fails, revert that commit on `main`.

Report the results to the storefront Lead; failures in 6 may need a storefront change, which the Lead schedules.

## 7. Coming on the storefront side

All of these are schema changes, so the CMS forms follow them with no CMS code change; rebuild the bundle after each merge.

| Storefront task | Effect on the CMS |
| --- | --- |
| 20.2f CMS readiness | `price` disappears from the product form in content mode (today the form shows it and the save fails). The catalog import script is blocked while the catalog source is `cms`, so it can no longer overwrite CMS edits. |
| 20.1a Analytics | A new settings document, `analytics`: tag IDs and a `consentRequired` switch. |
| 20.1b Search Console and listing data | New optional fields in `site` (verification tags) and `store` (review link). |
| 20.2e Store name in messages | WhatsApp templates gain the `{store}` placeholder. |
| 21.1a Labels and help | Every field gets a label (`title`) and help (`description`) in the language `CMS_LANGUAGE` picks. |
| 21.1b Fixed pages and settings | The build refuses an extra page or settings document, so a publish that creates one stops at the build check. |
| 21.13a Business profile in one place | `store` gains a required `phone` (the business number); `whatsapp.phone` becomes optional (empty means the store's phone). Copy gains the `{city}` placeholder. Rebuild the bundle once, together with the pending `viewAllBaseLabel`, `locality` and `countryCode`. |

## 8. Open questions for the CMS team

1. Can `uiHints` keys address fields inside a branch of a union-root collection (`settings`, `pages`) and inside a union array (`home.sections[]`)?
2. Does the form show `.describe()` as help text?
3. Field labels come from the field names, which are English camelCase (`greetingTemplate`). Can labels be set per field (Spanish for the editors), and where: a hint in the site config, or a `.describe()` convention on our side?
