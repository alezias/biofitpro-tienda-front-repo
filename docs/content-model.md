# Content model

The master glossary of every editable field in the store: what each key is, its type,
whether it is required, what it does, and its **Spanish label** for the CMS form.

- **Keys stay in English** (they are code). The values a store fills in, and the labels editors
  see, are in Spanish. The rule for every kind of text is in [implementation.md](development/implementation.md#10-language-of-code-content-and-the-cms).
- **Source of truth:** `src/content.config.ts`. The schemas it uses live in `src/lib/commerce/schema.ts`
  (catalog), `src/lib/pages/schema.ts` (page copy) and `src/lib/settings/schema.ts` (settings, one module per group in `src/lib/settings/schemas/`). Every field there carries a label
  (the Spanish one is the **Etiqueta (ES)** column below) and a help text, each in Spanish and in English, so the text
  sits beside the schema (see "Labels and help in the CMS"). The English help is the **Explanation** column. If the
  schema and this file disagree, the schema wins; fix this file.
- **Settings and shell copy** are the `settings` collection (`src/content/settings/*.yaml`), with a schema
  like the other collections. `src/data/settings/sku.json` is the one settings file that stays a plain data file.
- **INTERNAL** marks a field that editors see in the CMS but that is never shown on the site.

**Notation.**
- **Type:** `text`, `number`, `integer`, `yes/no`, `image`, `money` (amount + currency), `link`
  (label + href), `group` (an object with fields of its own), `list of …`.
- **Paths:** a dot path is a field inside a group (`hero.title`); `[]` is each item of a list
  (`variants[].sku`).
- **Req.:** ✓ required; – optional; "default X" is optional, and X when left out.

## Labels and help in the CMS

Every editor-visible field has a **label** (the schema `title`) and a **help** text (the schema description),
in Spanish and in English. AnangkeCMS shows the title as the field's name and the description as help under
it; without a title it shows its own default (the key, with camelCase split: "Greeting template").

- **Spanish is complete.** A field's Spanish label and Spanish help are both required (the type and a test
  enforce it). The label is the **Etiqueta (ES)** column in the tables below (a row that covers several keys, such as `nav.home`, `nav.shop`, gives each key its own label in the schema). The help is short, plain, says
  what the field changes on the site, and, for a field that holds placeholders, names each one and says it
  must stay ("Conserva `{store}`: el sitio lo reemplaza por el nombre de la tienda").
- **English** is the help alone (the **Explanation** column): an English label is optional, and none is written
  today, so with English on the CMS shows its default labels.
- **The switch:** `CMS_LANGUAGE` is `es` (the default) or `en`; anything else stops the build with a message.
  `src/content.config.ts` reads it once, through `src/lib/content-language.ts`, and hands the language to the
  three schema builders. Nothing else may import that module (a dependency-cruiser rule), so it never reaches a
  browser bundle. The CMS team sets it in the environment of their preview build; to switch, change it and
  rebuild their bundle. It changes only what the schemas carry: the built site is byte-identical with either
  value (labels never reach the pages), and with `en` the generated `.astro/collections/*.schema.json` is the
  same as before labels existed. Add the line to `.env.example`: `CMS_LANGUAGE=es`.
- **Messages** an editor sees when a check refuses a value (a repeated anchor, a `producto` hero without
  packshots, a stray `price`, a negative amount, the WhatsApp phone format, the SKU and `skuCode` formats, a link
  that is not https, a verification token with a space or brackets, a service ID in the wrong format, and
  the SKU problems the build lists) live in `src/lib/content-messages.ts`, each in both languages, and follow the
  same switch. A required text or number that is missing or empty gets one shared message, from `requiredError`
  in that module. An empty product, variant or category title is refused with it too.
  Messages Zod writes itself stay in English: a value of the wrong type, a list or group left out, and a list
  with too few items (a product with no variant).
- **UI hints** (`uiHints` in the CMS repository, keyed `<collection>.<path>`) still win over the schema title,
  and apply to every union branch that has the path. So keep **one meaning per field name inside a collection**,
  or give the field another name when it needs another label.
- **Fields left out of the forms.** The CMS edits content: words, photos, prices, facts, and which sections show and in what
  order. A field that is part of how the store works has the hint `"hidden": true` in `anangke.json`: the CMS shows no field
  for it, and a developer edits it in the file. These are the names only screen readers read, layout and behavior switches,
  the currency and the ids of the catalog, the lines of the WhatsApp order, and the texts of the checkout's errors. A test
  (`src/lib/cms-forms.test.ts`) checks that each hint names a field, that every field labelled "Accesible: …" has one, and
  that none hides a field a new product, category or list item needs. The tables below list these fields too.
  The hidden texts and switches below have a default in `src/lib/content-defaults.ts`, one object per document, and a
  store file may leave them out: the default is used, and a value the file writes wins. They are optional, the
  default being the Spanish text of the store. A store in another language writes its own values in the files, or
  changes that file.
  - `settings/header`: `skipLabel`, `aria` (`logo`, `nav`, `cart`, `menu`), `theme` (`toLight`, `toDark`)
  - `settings/nav-drawer`: `ariaDrawer`, `ariaNav`, `ariaClose`
  - `settings/product-card`: `ariaAdd`, `ariaChoose`, `ariaSoldOut`
  - `settings/search`: `openLabel`, `closeLabel`, `inputLabel`, `resultsLabel`, `escHint`, `ariaClear`, `viewAllBaseLabel`
  - `settings/cart`: `ariaDrawer`, `ariaClear`, `ariaClose`, `ariaRemove`, `ariaDecrease`, `ariaIncrease`, `ariaOrderStatus`, `checkoutPreparing`, `checkoutFailedPrefix`, `checkoutUnavailable`
  - `settings/whatsapp`: `missingPhoneMessage`, `orderRefTemplate`, `lineTemplate`, `lineTemplateNoVariant`, `totalTemplate`
  - `settings/site`: `titleSeparator`, `newTabHint`
  - `settings/analytics`: `consentRequired`
  - `pages/product`: `breadcrumbLabel`, `unavailableLabel`, `benefitsTitle`, `quantityLabel`, `quantityDecrease`, `quantityIncrease`, `mobileBar`, `imageZoom`, `zoomInLabel`, `zoomOutLabel`, `photoButtonLabel`
  - `pages/collection`: `breadcrumbLabel`, `categoriesLabel`; `pages/search` and `pages/info`: `breadcrumbLabel`
- `data:` documents (the JSON files) have no schema, so they can get labels only through hints.

**To add a field,** write its text beside it, in the helper of its schema file: `text` (and `link`, `meta`,
`picture`) from `sharedFields(language)` in `src/lib/pages/shared.ts`, `text`, `httpsUrl` and the other helpers of `fieldKit(language)` in
`src/lib/settings/shared.ts`, or `t(schema, text)` (the `labeler` of `src/lib/content-text.ts`) for a number, a switch or a list:

```ts
city: text({
  es: ['Ciudad', 'Línea de ciudad del pie de página y del bloque de contacto.'],
  en: 'City line of the footer and the contact block.',
}),
```

`es` is `[label, help]`. `en` is the help, or `[label, help]`. The walker `undescribedFields` (`src/lib/pages/shared.ts`)
fails the schema tests when a field, at any depth and in any union branch, has no Spanish label or no help.
A field that the code fills also says which placeholders it takes, as the second argument: `text({ … }, ['threshold'])`; with none it takes none (see **Placeholders** below). Then add the row to the table below. To add a message, add it to `messages` with both languages and raise it
with `message(name, language, values)`.

### `anangke.json`: the store's settings file for the CMS

It sits beside `package.json` and only AnangkeCMS reads it: the built site is the same with or without it. It
names the collections in Spanish, says which of them cannot gain or lose entries, locks `src/data/settings`
(`sku.json`: a changed prefix makes every product code invalid and stops the build), says which document is the
copy of each page, lists the pages the preview reloads (`/buscar/`), gives each collection the permalink of its page (`/producto/{id}/`,
`/tienda/{id}/`) and hides the internal `reviewNote` of a
product. Its `placeholders` name, for the CMS, the setting each placeholder's value is read from: `{store}`
from `settings/site#name`, `{city}` from `settings/store#city`, and `{threshold}` and `{surcharge}` from the
store settings. Its `$schema` is the CMS's own; an unknown key only warns there, a wrong value stops the CMS build.
When a collection, a page or one of the fields it names is renamed, change it here too.

---

## Catalog

### `products`: one product per file

`src/content/products/<handle>.md`. The file name is the URL handle (`/producto/<handle>/`). The fields
are the frontmatter; the Markdown text below it is the product description shown on the product page.
A product needs only a `title`, one variant with a price and one category: the site fills in the codes left
empty (`src/lib/commerce/codes.ts`), and an empty text counts as missing. Fields are listed in the form's order.
With `COMMERCE_PROVIDER=shopify`, Shopify fills this collection instead and the files are not used.

| Key | Type | Req. | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- |
| `title` | text | ✓ | Product name, as shown on the site. | Nombre |
| `images` | list of group | default `[]` | Product photos; the first is the main one. | Fotos (each one: Foto) |
| `images[].src` | image | ✓ | The photo: a file under `src/assets/` (local) or a URL (Shopify). | Imagen |
| `images[].alt` | text | default `""` | Describes the photo for screen readers and search engines. | Texto alternativo |
| `variants` | list of group | ✓ (≥ 1) | What the customer chooses from (size, flavor…). | Variantes (each one: Variante) |
| `variants[].title` | text | ✓ with 2 or more | What the customer picks, e.g. `M`, `Chocolate`. Left empty on the only variant: `Default` (not shown). | Nombre de la variante |
| `variants[].price` | money | ✓ | Price of this variant. | Precio de la variante |
| `variants[].available` | yes/no | default yes | Whether it can be bought. No: shown crossed out. | Disponible |
| `variants[].sku` | text | – | The product's SKU, optionally with `-SUFFIX` (`BFP-PRO-001-CHOC`). With no product SKU stored, a stored variant SKU keeps the format and the category code on its own. Left empty: the product's SKU for the only variant, else the variant id. | SKU de la variante |
| `variants[].id` | text | – | Unique id of the variant; the cart uses it. Don't change a stored one once orders exist. Left empty: the file name for the only variant, else the file name plus the variant's title as a slug (`whey-vainilla`). Renaming such a variant changes its id, and so does adding a second variant to a product whose only one has no stored id: a cart that holds it says the product is no longer available. Two variants of a product with the same id stop the build. | ID de la variante |
| `categories` | list of category | ✓ (≥ 1) | Categories the product is listed in (picked from `categories`). Optional with Shopify. | Categorías (each one: Categoría) |
| `description` | text | – | Plain-text summary for search results and link previews. Empty: taken from the description text. | Resumen (buscadores) |
| `descriptionHtml` | text | – | Description as HTML, filled by Shopify. Local products have no such field: they use the Markdown text. | Descripción HTML (Shopify) |
| `price` | money | – (Shopify only) | Local products store no price. The schema a CMS reads has no `price` field for them, so the form shows none, and a `price` line written in a local file still fails the build. Their price is the lowest variant price, available variants first (all variants if none is available). Shopify sends its own price. | – (no se edita; no aparece en el formulario) |
| `compareAtPrice` | money | – | Former price. When set and higher than `price`, the product shows as on sale. | Precio anterior |
| `tags` | list of text | default `[]` | Words for search and for the filter chips of a category, e.g. `vegano`. | Etiquetas (each one: Etiqueta) |
| `order` | number | – | Position in listings, lower first. A new product, with no number, shows first until it gets one. Several without one: by file name. | Orden |
| `draft` | yes/no | default no | A hidden product is not on the site and stays saved to show later (see "Hidden products" below). A CMS shows the field as its "Mostrar en el sitio" switch, which is on when `draft` is off. | Oculto |
| `brand` | text | – | Brand shown on the card and the product page, e.g. "Monverd". | Marca |
| `size` | text | – | Net content as printed on the label, e.g. "4 lb" or "120 softgels". | Contenido |
| `servings` | integer ≥ 1 | – | Servings per package. | Porciones |
| `benefits` | list of text | default `[]` | Benefits listed on the product page, one per item. | Beneficios (each one: Beneficio) |
| `includes` | list of text | default `[]` | Items of a combo, in order. | Incluye (combos) (each one: Producto) |
| `isCombo` | yes/no | default no | Marks a combo: the combo badge, the Combos page and "Combos listos". | Es combo |
| `promo` | text | – | Offer label shown as an orange pill, e.g. "3 x $50.00". | Promoción |
| `variantKind` | choice | default `flavor` | What the variants are: "flavor" (sabores) or "option" (presentations and other choices). | Tipo de variantes |
| `reviewNote` | text | – | **INTERNAL.** A note for editors, e.g. "the combo photo shows an item the list omits". Never shown on the site. | Nota de revisión (interna) |
| `catalogPage` | integer ≥ 1 | – | **INTERNAL.** The page of the source (PDF) catalog this product is on. Never shown on the site. | Página del catálogo (interna) |
| `sku` | text | – | Product SKU: `<PREFIX>-<CATEGORY CODE>-<NUMBER>`, e.g. `BFP-PRO-001`. Left empty (Shopify fills its own): the file name. A stored one must be unique in the catalog and use the `skuCode` of one of the product's categories. `npm run sku:next -- <CODE>` gives the next free one. | SKU |
| `id` | text | – | Internal id. Defaults to the file name. | ID interno |
| *(Markdown body)* | text | – | The description on the product page (Markdown: paragraphs, lists, bold). | Descripción |

#### Hidden products

`draft: true` hides a product without deleting it, to prepare a new one or to take one down for a while.

- It has no page and is in no list, count, search result, sitemap, price file or related products. A cart saved with it says it is no longer available, as for a deleted one.
- Its SKU and variant ids still count as taken.
- Inicio skips it in `featuredProduct`, `packshots` and `products`, which keep their entry for when it is shown again. A `featured` section with every pick hidden is not shown.
- A typed link to its page (`/producto/<handle>/`) in any page copy stops the publish, with a message that names the product and the document (see "Publish check" under "Links in the menus"). The page itself still renders in the CMS preview.
- A category with every product hidden is left out of the lists and keeps its page (see "Hidden categories").
- A CMS preview build also has the page of a hidden product, so it can be checked before it is shown; its lists still leave it out.

### `categories`: one category per file

`src/content/categories/<handle>.yaml`. The file name is the URL handle (`/tienda/<handle>/`).

| Key | Type | Req. | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- |
| `id` | text | – | Internal id. Defaults to the file name. | ID interno |
| `title` | text | ✓ | Category name, as shown on the site. | Nombre |
| `description` | text | default `""` | Short text under the category title. | Descripción |
| `image` | group | – | Picture of the category on the home page. | Imagen |
| `image.src` | image | ✓ | The picture (a file under `src/assets/`, or a URL from Shopify). | Imagen |
| `image.alt` | text | default `""` | Describes the picture for screen readers. | Texto alternativo |
| `skuCode` | text | – | Code of the category in product SKUs: 2–5 capitals or digits, e.g. `PRO`. Its products must use it (the build checks). | Código para SKU |
| `order` | number | – | Position in listings, lower first. | Orden |
| `draft` | yes/no | default no | A hidden category is not on the site and stays saved to show later (see "Hidden categories" below). A CMS shows the field as its "Mostrar en el sitio" switch, which is on when `draft` is off. | Oculto |
| `accent` | choice | default `default` | Color of the category tile on the home page: "default" (the store color) or one of the three accent colors of the theme: "accent-1", "accent-2" or "accent-3". | Color de acento |
| `icon` | choice | default `leaf` | Icon of the category tile on the home page: dumbbell, bolt, flame, curves, capsule, heart, shield, smile or leaf. | Ícono |

#### Hidden categories

`draft: true` hides a category without deleting it, as a hidden product (see above).

- It has no page on the site and is in no list: not the chips of Tienda or of the 404 page, not the footer, the search suggestions, the cart's empty state, the home tiles, the sitemap or the category names of the search index. A CMS preview build (`CMS_PREVIEW`) also makes its page, so an editor can check it; its lists still leave it out.
- Its products stay on sale in Tienda and in search. A product's page leaves the category out of its breadcrumb when the category is hidden, and takes the first of its other categories that is not.
- Inicio's `categories` section has no tile for it; a section with no tile left is not shown. The pick stays in the file.
- A menu, footer or page-copy link to it stops the publish, with a message in Spanish and in English that names the category.
- Combos are not a category: the combos page lists the combo products, which stay on sale, so hiding a category removes no combo. A store with no combo still has no combos page.

A category with no product on sale (a new one, or one whose products are all hidden) is left out of the same lists by itself, and comes back with its first product on sale. Its page stays, so a link to it never breaks and never stops a publish. The rules are in `src/lib/catalog/listed-categories.ts`.

---

## Information pages

### `info`: one page per file

`src/content/info/<name>.md`, at `/info/<name>/`. The prefix keeps a new page from taking the address of a page of the site. The fields are the frontmatter; the Markdown text below it is the text of the page. The CMS adds, hides and deletes these pages ("Páginas de información", "Nueva página"). Both stores' files are local, with any commerce provider.

| Key | Type | Req. | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- |
| `title` | text | ✓ | Heading of the page; words between `*asterisks*` are emphasized. Placeholders: `{store}`, `{city}`, `{threshold}`, `{surcharge}`. | Título |
| `summary` | text | ✓ | Line under the heading, and the search-result text when `meta.description` is empty. Same placeholders. | Resumen |
| `draft` | yes/no | default no | A hidden page is not on the site. A CMS shows the field as its "Mostrar en el sitio" switch. | Oculto |
| `order` | number | – | Position in "Más ayuda", lower first. A page with no number shows first; several without one, by file name. | Orden |
| `meta` | group | – | Search engines and link previews. | SEO |
| `meta.title` | text | – | Name in the browser tab and search results. Empty: the page title. Same placeholders. | Título SEO |
| `meta.description` | text | – | Search-result and link-preview text. Empty: the summary. Same placeholders. | Descripción SEO |
| *(Markdown body)* | text | – | The text of the page: headings, lists, bold and links. A level 1 heading is shown as level 2. **No placeholders here**: `{store}` would show as typed. | Texto |

- The page shows the path "Inicio / title", the title, the summary and the text. Beside it (below it on a phone) are the box with the WhatsApp button and "Más ayuda", the other shown pages (at most five, by `order`); with none, that list is left out. The words of both boxes are in `pages/info` (below).
- A shown page is in the sitemap. The pages do not add themselves to the footer: add the link (`/info/<name>/`) to the help list in `footer.yaml`.
- A hidden page has no address and is in no list. A CMS preview build (`CMS_PREVIEW`) makes its page. A menu, footer, page-copy or page-text link to it stops the publish (see "Publish check" under "Links in the menus"). The links inside its own text are checked once it is shown.

---

## Page copy

One collection, `pages`: one file per page in `src/content/pages/`. Each file's `template` field says
which page it is, and picks that page's fields (a Zod discriminated union, `pagesSchema` in
`src/lib/pages/schema.ts`). In the CMS the documents are `pages/<file name>`, and each shows only
its page's fields. Pages read them with `getPage('<file name>')`. All fields are required unless marked.

The set of pages is fixed: `home`, `collection`, `product`, `about`, `contacts`, `search`, `not-found` and `info`. Do not create or rename a page document. A file with any other name fails every full build (`src/lib/fixed-set-loader.ts`, which runs once when the collection loads), with a message in Spanish and English that names the file; delete it. A missing page also fails the build.

- **`template`:** set it to the file name (`home.yaml` has `template: "home"`). `getPage` fails the
  build when they differ. When a page file is created in the CMS, the CMS asks for the type first;
  pick the one matching the file name. The CMS does not show the field afterwards.
- **UI hints** for page fields are keyed `pages.<path>`, e.g. `'pages.hero.title': { label: 'Título' }`.
  A hint applies to every page type that has that path, and wins over the schema label.

- **Shared shapes:**
  - `meta` is `{ title?, description? }` for search engines.
  - A **link** is `{ label, href }`.
  - An **image** is `{ src, alt }`, with `src` a file under `src/assets/`.
- **HTML fields:** fields ending in `Html` may contain HTML links.
- **Placeholders:** a name in braces, such as `{n}` or `{title}`, is filled in by the page; keep it. Each text field takes only the placeholders the code fills in it (its schema declares them). The schema refuses any other `{...}` (`{treshold}`, `{ threshold }`) and any lone brace, with a message that names it and lists the valid ones, so a typo cannot be published. A text without its placeholder is allowed. A field that writes store values takes `{store}`, `{city}`, `{threshold}` and `{surcharge}` (the legal line also `{year}`); the names are `STORE_PLACEHOLDERS` and `WHATSAPP_TEMPLATE_PLACEHOLDERS` in `src/lib/placeholders.ts`. The help of a field that names `{threshold}` or `{surcharge}` ends with where that value is edited; a field that takes them without naming them says nothing about it.
- **Business values:** copy names the store, the city, the free-shipping threshold and the card surcharge by placeholder, never by value: `{store}` (`name` in `site.yaml`), `{city}` (`city` in `store.yaml`, the line the site shows, such as `Quito, Ecuador`), `{threshold}` (`freeShippingThreshold` in `store.yaml`, written as `$30`) and `{surcharge}` (`cardSurchargePct`, written as `6`). Each value lives once, in the settings. A test fails on a literal threshold (`$30`) or surcharge (`6%`) in the page or settings files. The WhatsApp messages (the five in `whatsapp.yaml`, `askMessage` and `prefill`) write `{store}` too: the settings reader fills it in, so every reader of the messages gets the name, and a test fails on the name typed out in one of them. The prose and the picture texts keep the name written out: describing the store and its pictures is the editor's job.

**Shared fields** (wherever they appear):

| Key | Type | Req. | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- |
| `template` | choice | ✓ | Which page the file is (`home`, `about`, …). Same as the file name; set once. | Tipo de página |
| `meta` | group | ✓ | Search engines and link previews. | SEO |
| `meta.title` | text | – | Page name in the browser tab and search results, e.g. "Nosotros". The site adds the separator and the store name (`site.yaml`, `titleSeparator`): "Nosotros — BioFitPro". Empty: the home page title. | Título SEO |
| `meta.description` | text | – | Search-result and link-preview text. Empty: the site default. Placeholders: `{store}`, the store name, and `{city}`, the store city. | Descripción SEO |
| `….label` (in a link) | text | ✓ | Text of the link or button. | Texto |
| `….href` (in a link) | text | ✓ | Where it goes: a path (`/nosotros/`) or a full URL. A path to a category (`/tienda/<handle>/`), a product (`/producto/<handle>/`) or an information page (`/info/<name>/`) must name one that exists and is not hidden, or the publish stops. The menu and help links (`header.yaml`, `footer.yaml`) take only a path or a full `https://` address, and their paths must be pages (see "Links in the menus"). | Enlace |
| `….src` (in an image) | image | ✓ | The image file. | Imagen |
| `….alt` (in an image) | text | default `""` | Describes the image for screen readers. | Texto alternativo |

### `home.yaml` (`template: "home"`)

The home page is a list of sections in `sections`, shown in list order. To move a section, move
its item in the list; to hide one, set `hidden: true`; to add one, add an item with its `type`.
Nosotros is built the same way (see `about.yaml`), and takes every type below except `hero`.
Each item names its kind in `type`: `hero`, `categories`, `featured`, `howToOrder`, `goals`,
`combos`, `faq`, `offers` or `social`, and has the fields of that kind below (`hero.eyebrow` is
the `eyebrow` of the item whose `type` is `hero`). Each section heading has `eyebrow`, `title`
and, where the design has one, `lead` and `link`. Words between `*asterisks*` in a heading or the
banner headline are emphasized. A `combos` section with no combo in the catalog is not shown. The same goes for the combos page: with no combo in the catalog the store has no combos page, no Combos link in the menu, no Combos chip and no sitemap entry for it (`src/lib/catalog/listing.ts`, `hasCombos`). A link in the copy to `/tienda/combos/` stops the publish in that store, as a link to a category that does not exist does (see "Publish check" under "Links in the menus").

The footer's default help links go to the section with `anchor: "preguntas"` (the `faq` section); keep that anchor, and keep that section shown. The default payment and shipping links open the questions with the anchors `faq-pagos` and `faq-envios` when the home page shows them, and go to `preguntas` otherwise. An anchor of a menu or help link works the same way (see "Links in the menus"). Each anchor is used once on the page, questions included; a repeated one is refused. A `producto` hero without `packshots` is refused.

`featuredProduct`, `packshots`, `products` and `handles` link to catalog entries: picked from `products` or `categories` with the local catalog, typed handles with Shopify. A code that names no entry stops the build, and so does a product listed twice in `products`; a hidden product or category is skipped, and a `categories` section with no tile left is not shown.

Lists take a range of items, not a fixed count; the section lays out any count in its range.

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `meta` | group | See shared fields. | SEO |
| `sections` | list of sections | The sections of the page, in page order. | Secciones |
| `sections[].type` | choice | Kind of section. Set when the section is added; do not change it. | Tipo de sección |
| `sections[].hidden` | yes/no (default no) | Hide the section without deleting its copy. The footer and help links go to the anchor `preguntas`, and the payment and shipping links to their questions: hiding the section that has them leaves them pointing at nothing. | Oculta |
| `sections[].anchor` | text (optional) | Name of the section in a link (`/#name`): lowercase letters, digits and hyphens. Each anchor is used once on the page. The footer's help links go to `preguntas`, so keep it on the questions section. | Ancla |
| `hero` | group | Top banner of the home page. | Portada |
| `hero.variant` | choice `lifestyle` or `producto` (default `lifestyle`) | Hero variant: lifestyle (full-width photo behind the copy) or producto (packshots beside the copy, with a product card). Each variant shows only the fields it needs. | Variante de portada |
| `hero.eyebrow` | text | Small line above the headline. | Antetítulo |
| `hero.headline` | text | Main heading. Words between *asterisks* are emphasized. | Título |
| `hero.lead` | text | Paragraph under the headline. | Texto |
| `hero.primaryButton` | link | Main button. | Botón principal |
| `hero.whatsappButtonLabel` | text | Text of the button that opens WhatsApp. The number comes from the settings. | Botón de WhatsApp |
| `hero.whatsappButtonShortLabel` | text (optional) | Short text of the WhatsApp button on a phone, e.g. "Consultar". Empty: the phone shows the full text. The full text stays the name of the button for screen readers. | Botón de WhatsApp en el teléfono |
| `hero.chips` | list of text (1 to 3) | One to three small badges under the buttons, e.g. the free-shipping note. The first gets a truck, the others a check. They show on tablets and computers (from `md`), not on a phone. You can use `{threshold}`, `{surcharge}` and `{store}`: the site fills them in. | Etiquetas |
| `hero.featuredProduct` | product (optional) | The product whose card sits on the picture. Empty: no card. | Producto de la tarjeta |
| `hero.packshots` | list of product (1 to 2, optional) | Packshots of the producto variant: one or two products, in order. Required by that variant; the lifestyle variant does not show them. | Productos de portada |
| `hero.packshots[]` | product | One packshot. The first is the large one; the second overlaps it. | Producto |
| `hero.image` | group (optional) | Large picture beside the headline (lifestyle variant). | Imagen de portada |
| `hero.image.src` | image | An image file under `src/assets/`. | Imagen |
| `hero.image.alt` | text | Text that describes the image for screen readers. | Texto alternativo |
| `categories` | group | Category tiles. | Categorías |
| `categories.eyebrow` | text | Small line above the title. | Antetítulo |
| `categories.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `categories.link` | link | Link beside the title. | Enlace de la sección |
| `categories.handles` | list of category (2 to 12) | Two to twelve category tiles, in order. Two or three fill one row on a computer; with more, four to a row. On the phone, two to a row, and an odd last one takes the full row. | Categorías mostradas |
| `featured` | group | Featured products: one to eight, in the order of the list. | Destacados |
| `featured.eyebrow` | text | Small line above the title. | Antetítulo |
| `featured.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `featured.link` | link | Link beside the title. | Enlace de la sección |
| `featured.products` | list of product (1 to 8) | One to eight products, in order: four to a row, two on the phone. Each product once. | Productos mostrados |
| `featured.products[]` | product | One product card. They show in this order. | Producto |
| `howToOrder` | group | How to order, in three to five steps. | Cómo pedir |
| `howToOrder.eyebrow` | text | Small line above the title. | Antetítulo |
| `howToOrder.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `howToOrder.steps` | list of group (3 to 5) | Three to five steps, in order, side by side on wide screens. | Pasos |
| `howToOrder.steps[].number` | text (optional) | Number on the step, e.g. `01`. Empty: the step has no number. | Número |
| `howToOrder.steps[].title` | text | Heading of the step. | Título del paso |
| `howToOrder.steps[].text` | text | Paragraph of the step. You can use `{threshold}`, `{surcharge}` and `{store}`: the site fills them in. | Texto del paso |
| `howToOrder.button` | group | Button that starts an order. | Botón de inicio de pedido |
| `howToOrder.button.label` | text | Text of the button; it goes to the shop. | Texto del botón |
| `goals` | group | Goals: routes to choose from. | Tu objetivo |
| `goals.eyebrow` | text | Small line above the title. | Antetítulo |
| `goals.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `goals.lead` | text | Paragraph under the title. | Texto |
| `goals.items` | list of group (1 to 4) | One to four goal cards, in order. | Objetivos |
| `goals.items[].number` | text (optional) | Number on the card, e.g. `01`. Empty: the card has no number. | Número |
| `goals.items[].title` | text | Heading of the goal. | Título del objetivo |
| `goals.items[].text` | text | Paragraph of the goal. | Texto del objetivo |
| `goals.items[].image` | group (optional) | Picture of the goal. | Imagen del objetivo |
| `goals.items[].image.src` | image | An image file under `src/assets/`. | Imagen |
| `goals.items[].image.alt` | text | Text that describes the image for screen readers. | Texto alternativo |
| `goals.items[].link` | link | Link to a category or to the shop. | Enlace del objetivo |
| `combos` | group | Combos: the products flagged as combos. The section shows at most 3, in catalog order; the rest are only in the shop. | Combos |
| `combos.eyebrow` | text | Small line above the title. | Antetítulo |
| `combos.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `combos.lead` | text | Paragraph under the title. | Texto |
| `combos.link` | link | Link beside the title, to all the combos. | Enlace de la sección |
| `faq` | group | Frequently asked questions. | Preguntas frecuentes |
| `faq.eyebrow` | text | Small line above the title. | Antetítulo |
| `faq.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `faq.lead` | text | Paragraph under the title. You can use `{threshold}`, `{surcharge}` and `{store}`: the site fills them in. | Texto |
| `faq.askLabel` | text | Button under the questions; it opens WhatsApp. | Botón de WhatsApp |
| `faq.askMessage` | text | Text of the message that opens in WhatsApp with the question button. Placeholder: `{store}`. | Mensaje de la pregunta |
| `faq.items` | list of group (1 to 12) | One to twelve questions, in order. The first one is open. | Preguntas |
| `faq.items[].anchor` | text (optional) | Name of the question in a link (`/#name`): lowercase letters, digits and hyphens. A link to it opens the question and scrolls to it. Each anchor is used once on the page. Empty: the question has no link. The footer opens the payment question as `faq-pagos` and the shipping cost question as `faq-envios`. | Ancla |
| `faq.items[].question` | text | Question. | Pregunta |
| `faq.items[].answer` | text | The answer, which opens when the question is tapped. You can use `{threshold}`, `{surcharge}` and `{store}`: the site fills them in. | Respuesta |
| `offers` | group | Offers by WhatsApp: a button that opens the chat with the message ready. | Ofertas por WhatsApp |
| `offers.eyebrow` | text | Small line above the title. | Antetítulo |
| `offers.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `offers.lead` | text | Paragraph under the title. | Texto |
| `offers.buttonLabel` | text | Button that opens WhatsApp with the offers message already written. The message is `offersTemplate` in the WhatsApp settings. No number is asked. | Texto del botón |
| `offers.helper` | text | Small note under the button. | Nota |
| `social` | group | Social networks: Instagram and TikTok. | Redes |
| `social.eyebrow` | text | Small line above the title. | Antetítulo |
| `social.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `social.lead` | text | Paragraph under the title. | Texto |
| `social.instagram` | group | Instagram card. | Instagram |
| `social.instagram.name` | text | Name of the network on the card, e.g. "Instagram". | Nombre de la red |
| `social.instagram.followLabel` | text | Text of the follow button. | Botón seguir |
| `social.instagram.profileLabel` | text | Text of the button that opens the profile. | Botón del perfil |
| `social.instagram.posts` | list of group (3 to 9) | Three to nine latest posts, in order, three to a row. | Publicaciones |
| `social.instagram.posts[].image` | group (optional) | Picture of the post. | Imagen de la publicación |
| `social.instagram.posts[].image.src` | image | An image file under `src/assets/`. | Imagen |
| `social.instagram.posts[].image.alt` | text | Text that describes the image for screen readers. | Texto alternativo |
| `social.instagram.posts[].video` | yes/no (default no) | Whether the post is a video; it gets a play mark. | Es video |
| `social.tiktok` | group | TikTok card. | TikTok |
| `social.tiktok.name` | text | Name of the network on the card, e.g. "TikTok". | Nombre de la red |
| `social.tiktok.followLabel` | text | Text of the follow button. | Botón seguir |
| `social.tiktok.fallbackLabel` | text | Link to the TikTok profile, shown when the embed is blocked. | Enlace de respaldo |
| `social.tiktok.snapshots` | group (optional) | Screenshots of the TikTok widget, shown in the card until the live embed has loaded so the swap is hardly noticed. A width with no screenshot shows the video covers instead. The numbers in a screenshot go stale: the live embed shows the real ones. | Capturas del widget |
| `social.tiktok.snapshots.mobile` | image (optional) | Picture of the narrow TikTok card, as on a phone, shown while the live content loads. Use a screenshot of the narrow layout of the TikTok widget. With no picture, the video covers show instead. Shown below 600 px and from 768 to 1199 px. The shipped file is `src/assets/site/tiktok/widget-mobile.png`; replacing it under the same name needs no edit here. | Captura estrecha |
| `social.tiktok.snapshots.mobile.src` | image | An image file under `src/assets/`. | Imagen |
| `social.tiktok.snapshots.mobile.alt` | text | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.snapshots.desktop` | image (optional) | Picture of the wide TikTok card, as on a computer, shown while the live content loads. Use a screenshot of the wide layout of the TikTok widget. With no picture, the video covers show instead. Shown from 600 to 767 px and from 1200 px. The shipped file is `src/assets/site/tiktok/widget-desktop.png`; replacing it under the same name needs no edit here. | Captura ancha |
| `social.tiktok.snapshots.desktop.src` | image | An image file under `src/assets/`. | Imagen |
| `social.tiktok.snapshots.desktop.alt` | text | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.covers` | list of image (0 to 6, optional) | Up to six video covers, shown in the card until the TikTok embed has loaded, for any width that has no screenshot; empty tiles take the place of any missing. | Portadas de videos |
| `social.tiktok.covers[].src` | image | An image file under `src/assets/`. | Imagen |
| `social.tiktok.covers[].alt` | text | Text that describes the image; the placeholder shows the covers as decoration. | Texto alternativo |

### `collection.yaml` (`template: "collection"`) (every category page)

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `homeLabel` | text | First item of the breadcrumb: the home page, e.g. "Inicio". | Inicio (migas) |
| `shopLabel` | text | Name of the store: the title of the Tienda page and its breadcrumb item, e.g. "Tienda". | Tienda |
| `breadcrumbLabel` | text | Accessible name of the breadcrumb, e.g. "Ruta de navegación". | Accesible: ruta |
| `categoriesLabel` | text | Accessible name of the row of category chips, e.g. "Categorías". | Accesible: categorías |
| `allLabel` | text | Chip that shows every product, e.g. "Todos". | Filtro "todos" |
| `combosLabel` | text | Chip and title of the combos list, e.g. "Combos". Shown only when the catalog has a combo. | Combos |
| `freeShippingBadge` | text | Badge in the page header. `{threshold}` becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}". | Envío gratis |
| `sortLabel` | text | Label of the sort menu, e.g. "Ordenar". | Etiqueta de orden |
| `sortOptions` | group | Texts of the three options of the sort menu. The options and their order are fixed in the code (`SORT_MODES`). | Opciones de orden |
| `sortOptions.popular` | text | First option: the order of the list, e.g. "Más pedidos". | Más pedidos |
| `sortOptions.priceAsc` | text | Second option, the lowest price first, e.g. "Precio: menor a mayor". | Precio: de menor a mayor |
| `sortOptions.priceDesc` | text | Third option, the highest price first, e.g. "Precio: mayor a menor". | Precio: de mayor a menor |
| `resultCount` | group | Count above the grid. Has `one` and `many`; `{shown}` and `{total}` are filled in. | Contador |
| `resultCount.one`, `resultCount.many` | text | Text for exactly one product, and for any other number, e.g. "{shown} de {total} producto" and "{shown} de {total} productos". | Uno, varios |
| `loadMoreLabel` | text | Button under the grid that shows the next page of products, e.g. "Ver más productos". | Ver más |
| `emptyCollection` | text | Shown when the list has no products. | Categoría vacía |

### `product.yaml` (`template: "product"`) (every product page)

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `breadcrumbLabel` | text | Accessible name of the breadcrumb. | Nombre de la ruta |
| `breadcrumbHome` | text | First item of the breadcrumb, e.g. "Inicio". | Migas: inicio |
| `breadcrumbShop` | text | Second item of the breadcrumb, a link to the store, e.g. "Tienda". | Migas: tienda |
| `flavorLegend` | text | Label above the flavor chips, e.g. "Sabor". | Título de sabores |
| `optionLegend` | text | Label above the option chips (presentations and other choices), e.g. "Presentación". | Título de presentaciones |
| `unavailableLabel` | text | Read by screen readers after the name of an option that is sold out, e.g. "Agotado". | Texto de agotado |
| `servingsTemplate` | text | Servings in the line under the title. `{servings}` becomes the number, e.g. "{servings} porciones". | Porciones |
| `includesTitle` | text | Heading of a combo's list of items, e.g. "Incluye". | Título de incluye |
| `benefitsTitle` | text | Heading of the benefits list, read by screen readers only, e.g. "Beneficios". | Título de beneficios |
| `quantityLabel` | text | Accessible name of the quantity control, e.g. "Cantidad". | Nombre de la cantidad |
| `quantityDecrease` | text | Accessible name of the minus button of the quantity control, e.g. "Restar uno". | Accesible: restar |
| `quantityIncrease` | text | Accessible name of the plus button of the quantity control, e.g. "Sumar uno". | Accesible: sumar |
| `addToCart` | text | Button that adds the chosen option and quantity to the cart. | Botón agregar al carrito |
| `orderWhatsapp` | text | Green button that orders this product alone in a WhatsApp chat; with other products or another flavor in the cart it asks first (unless this one is sold out and not in the cart). | Botón pedir solo este producto |
| `orderNow` | text (default "Pedir solo esto") | The green button while the compact bar is stuck to the bottom of a phone screen; keep it very short. | Botón corto de WhatsApp (teléfono) |
| `addCountToCart` | text (default "Agregar {count} al carrito") | The add button while the bar is stuck and the quantity is 2 or more. `{count}` becomes the quantity. | Botón agregar varios (teléfono) |
| `askTitle` | group | Title of the panel shown when the green button is pressed with other products or another flavor in the cart. Has `one` and `many`; `{count}` is filled in. | Pregunta: título |
| `askTitle.one`, `askTitle.many` | text | For one product, and for any other number, e.g. "Ya tienes {count} productos en tu carrito". | Uno, varios |
| `askQuestion` | text | Line under the panel's title. `{product}` becomes the product name. | Pregunta: texto |
| `askAdd` | text | Choice that adds the product and opens the cart. | Pregunta: agregar |
| `askViewCart` | text | Replaces the add choice when this product and flavor are already in the cart. | Pregunta: ver carrito |
| `askCancel` | text | Closes the panel and does nothing. | Pregunta: cancelar |
| `mobileBar` | choice `labeled` or `compact` (default `compact`) | Style of the fixed buy bar at the bottom of the phone screen. `labeled`: two rows with the written buttons. `compact`: one short row with "Agregar al carrito" and a short WhatsApp button (`orderNow`), which grows into the labeled bar where the page reaches its place. Desktop is not affected. | Barra de compra en el móvil |
| `freeShippingBadge` | text | Badge on the photo. `{threshold}` becomes the free-shipping amount. | Insignia de envío gratis |
| `imageZoom` | yes/no (default yes) | Show the zoom button on the product photo. No: no button and no zoom script. Products without a photo never get it. | Zoom de la foto |
| `zoomInLabel` | text | Accessible name of the zoom button while the photo is small, e.g. "Ampliar foto". | Nombre: ampliar |
| `zoomOutLabel` | text | Accessible name of the zoom button while the photo is enlarged, e.g. "Reducir foto". | Nombre: reducir |
| `photoButtonLabel` | text (default "Ver foto {n} de {total}") | Accessible name of each small photo under the main photo, when the product has two or more. `{n}` is the photo's number and `{total}` how many there are. | Nombre: foto pequeña |
| `assurance` | list of group | Assurance row under the product info: up to 4 items, in order. An empty list hides the row. | Garantías (each one: Garantía) |
| `assurance[].icon` | choice | One of `truck`, `clock`, `shield`, `check`, `phone`. | Ícono |
| `assurance[].text` | text | A short promise in the row under the product information. You can use `{threshold}`, `{surcharge}` and `{store}`: the site fills them in. | Texto |
| `relatedEyebrow` | text | Small label above the related products, e.g. "También te puede gustar". | Etiqueta de relacionados |
| `relatedTitle` | text | Heading of the related products. One word between asterisks is emphasized. | Título de relacionados |
| `relatedLinkLabel` | text | Link to the product's category, e.g. "Ver más". | Enlace de relacionados |
| `relatedCount` | number | How many related products to show: a whole number from 1 to 8. | Cantidad de relacionados |

### `about.yaml` (`template: "about"`) (Nosotros)

A list of sections in `sections`, shown in list order, as on the home page: move, hide, add or remove items the same way. It takes the types `story`, `values`, `brands` and `closing`, and every type of `home.yaml` except `hero`, with the same fields (see the table above). A section borrowed from the home page holds its own words: editing the questions here does not change the home page's.

The `story` holds the page's main title, so the list has it exactly once, and it is always shown; it can move. A list without it or with two is refused, with a message in Spanish and English. It has no `hidden` field, so the CMS offers no switch for it. A file that still carries `hidden` on the `story` builds without an error: the key is ignored and the story shows. Each anchor is used once on the page. Sections with nothing to show are left out, as on the home page. Menu and footer links to `/#name` mean the home page's sections only, never these. Catalog links in any section, borrowed ones too, are checked at publish as the rest of the page copy.

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `meta` | group | See shared fields. | SEO |
| `sections` | list of sections | The sections of the page, in page order. Each holds its own words: editing the questions, the steps or another section here does not change the home page. | Secciones |
| `sections[].type` | choice | Kind of section. Set when the section is added; do not change it. | Tipo de sección |
| `sections[].hidden` | yes/no (default no) | Hide the section without deleting its copy. The `story` has no such field. | Oculta |
| `sections[].anchor` | text (optional) | Name of the section in a link to this page (`/nosotros/#name`): lowercase letters, digits and hyphens. Each anchor is used once on the page, questions included. | Ancla |
| `story` | group | The story of the shop, with the main title of the page. It goes once; it can move in the list and is always shown. | Historia |
| `story.eyebrow` | text | Small line above the heading. | Antetítulo |
| `story.headline` | text | Main heading. A phrase in single asterisks is shown in the accent color. | Título |
| `story.paragraphs` | list of text (1 to 3) | One to three paragraphs under the heading. The first is the larger lead. | Párrafos (each one: Párrafo) |
| `story.buttons` | list of link (1 to 2) | One or two buttons: the first is the main one. | Botones |
| `story.image` | image (optional) | Photo beside the text. Leave the whole field out to hide the photo slot. | Foto (opcional) |
| `values` | group | What the shop cares about, in cards. | Valores |
| `values.eyebrow` | text | Small line above the title. | Antetítulo |
| `values.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `values.items` | list of group (2 to 6) | Two to six values, one card each. | Valores (each one: Valor) |
| `values.items[].icon` | choice: shield, heart, truck, leaf | The drawing on the card. | Ícono |
| `values.items[].title` | text | Name of the value. | Nombre |
| `values.items[].text` | text | One or two sentences about the value. | Texto |
| `brands` | group | The brands of the catalog, as chips; each one links to the search results of its brand. With no brand, the section is not shown. | Marcas |
| `brands.eyebrow` | text | Small line above the title. | Antetítulo |
| `brands.title` | text | Heading. Words between *asterisks* are emphasized. | Título |
| `brands.moreLabel` | text | Button under the brand chips on a phone, which shows the first ten; it shows the rest. | Botón: ver todas las marcas |
| `closing` | group | A band with a question and two buttons. | Banda final |
| `closing.title` | text | Large text of the band, e.g. "¿Listo para pedir?". | Pregunta |
| `closing.shop` | link | The first button, to the shop: its text and its path, e.g. "Ver productos" and `/tienda/`. | Botón: tienda |
| `closing.whatsappLabel` | text | Text of the WhatsApp button, which opens WhatsApp with the store greeting, e.g. "Escríbenos por WhatsApp". | Botón de WhatsApp |

### `contacts.yaml` (`template: "contacts"`) (Contacto)

A list of sections in `sections`, shown in list order, as on Nosotros: move, hide, add or remove items the same way. It takes the types `heading`, `contact` and `map`, and every type of `home.yaml` except `hero`, with the same fields (see the table above). A section borrowed from the home page holds its own words: editing its questions here does not change the home page's.

The `heading` holds the page's main title, so the list has it exactly once, and it is always shown; it can move. A list without it or with two is refused, with a message in Spanish and English. It has no `hidden` field, so the CMS offers no switch for it. The `contact` section (the cards and the form) goes once, hidden or not: a second one is refused, so the page never draws two forms. The `map` is optional and goes once, hidden or not, and a second one is refused the same way: with no map in the list, with the map hidden, or with no location or map link in the store settings, the page draws no map. Its anchor is always `mapa`, so no other section of the page may take that anchor. The footer's address and the address card's link go to the map while the page draws it; otherwise to the store's directions in Google Maps, and otherwise to the contact page. Each anchor is used once on the page. Sections with nothing to show are left out, as on the home page. Catalog links in any section, borrowed ones too, are checked at publish as the rest of the page copy.

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `meta` | group | See shared fields. | SEO |
| `sections` | list of sections | The sections of the page, in page order. Each holds its own words: editing the questions or another section here does not change the home page. | Secciones |
| `sections[].type` | choice | Kind of section. Set when the section is added; do not change it. | Tipo de sección |
| `sections[].hidden` | yes/no (default no) | Hide the section without deleting its copy. The `heading` has no such field. | Oculta |
| `sections[].anchor` | text (optional) | Name of the section in a link to this page (`/contacto/#name`): lowercase letters, digits and hyphens. Each anchor is used once on the page. The `map` has none: its anchor is always `mapa`. | Ancla |
| `heading` | group | The main title of the page: a small label, the title and a paragraph. It goes once; it can move and is always shown. | Encabezado |
| `heading.eyebrow` | text | Small label above the heading. | Etiqueta superior |
| `heading.headline` | text | Main heading. A phrase in single asterisks is shown in the accent color. | Título |
| `heading.lead` | text | Paragraph under the heading. | Texto |
| `contact` | group | The contact cards and the form, in one section. It goes once, hidden or not: a second one is refused. | Contacto |
| `contact.cards.whatsapp.label`, `.helper`, `.prefill` | text | WhatsApp card (highlighted): label, small line, text the link opens with (placeholder `{store}`). | WhatsApp: etiqueta, texto, mensaje inicial |
| `contact.cards.phone.label`, `.helper` | text | Phone card: label, small line. The number comes from the settings. | Teléfono: etiqueta, texto |
| `contact.cards.address.label` | text | Address card label. The address and city come from the settings. Its link goes to the map of this page while the map is shown, else to the store's directions in Google Maps. | Dirección: etiqueta |
| `contact.cards.hours.label`, `.helper` | text | Hours card: label, small line. The hours come from the settings. | Horario: etiqueta, texto |
| `contact.cards.tiktok.label`, `.helper` | text | TikTok card: label, small line. The handle and link come from the settings. | TikTok: etiqueta, texto |
| `contact.cards.instagram.label`, `.helper` | text | Instagram card: label, small line. The handle and link come from the settings. | Instagram: etiqueta, texto |
| `contact.form.title` | text | Heading above the form. | Formulario: título |
| `contact.form.nameLabel`, `contact.form.namePlaceholder` | text | Name field label and example text. The name is optional: the label says so ("Nombre (opcional)"). The form has no phone field. | Formulario: nombre |
| `contact.form.messageLabel`, `contact.form.messagePlaceholder` | text | Message field label and example text. | Formulario: mensaje |
| `contact.form.submitLabel` | text | Button that opens WhatsApp with the message. | Formulario: botón |
| `contact.form.note` | text | Note under the button. | Formulario: nota |
| `contact.form.errors.message` | text | Message for the required field left empty: the message. | Formulario: errores |
| `map` | group | The store map: the frame, its placeholder text and the directions button. Optional and once, hidden or not; not drawn with no location or map link in the settings. | Mapa |
| `map.title` | text | Title of the map frame, read by screen readers. | Mapa: título |
| `map.fallback` | text | Text on the placeholder behind the map, shown while it loads or if it is blocked. Placeholder: `{city}`, the store city. | Mapa: texto de espera |
| `map.directions` | text | Label of the button under the map that opens the address in Google Maps in a new tab, e.g. "Cómo llegar". | Mapa: botón de cómo llegar |

### `not-found.yaml` (`template: "not-found"`) (the 404 page)

The page also shows the search box and the first four categories of the catalog (no copy of its own; the chips are the category chips of the shop).

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `meta` | group | See shared fields. | SEO |
| `title` | text | Main heading. | Título |
| `text` | text | Paragraph. | Texto |
| `ctaPrimary` | link | Main button. | Botón principal |
| `ctaSecondary` | link | Second button. | Botón secundario |

### `search.yaml` (`template: "search"`) (Búsqueda: the results page at `/buscar/`)

The page lists the products that match `?q=` (the text of the header search and of the bar on the shop pages), best match first. With no text, or one that is too short, it lists every product. The search page is not in the sitemap and asks search engines not to index it. The text of the search field, its hints and its popular terms are in the `search` settings (below).

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `meta` | group | See shared fields. | SEO |
| `homeLabel` | text | First item of the breadcrumb: the home page, e.g. "Inicio". | Inicio (migas) |
| `breadcrumbLabel` | text | Accessible name of the breadcrumb, e.g. "Ruta de navegación". | Accesible: ruta |
| `pageLabel` | text | Last item of the breadcrumb: this page, e.g. "Buscar". | Buscar (migas) |
| `eyebrow` | text | Small label above the heading, e.g. "Búsqueda". | Etiqueta superior |
| `title` | text | Main heading, e.g. "Buscar productos". | Título |
| `allLabel` | text | Line above the products while there is no search text and the page shows every product, e.g. "Todos los productos". | Sin búsqueda |
| `resultCount` | group | Line above the results. Has `one` and `many`; `{n}` becomes the number of results and `{q}` the text searched. | Conteo de resultados |
| `resultCount.one`, `resultCount.many` | text | Text for exactly one result, and for any other number, e.g. "{n} resultado para «{q}»" and "{n} resultados para «{q}»". | Uno, varios |
| `emptyText` | text | Message when no product matches. `{q}` is the text searched, e.g. "No encontramos resultados para «{q}». Prueba con otra palabra o mira toda la tienda." | Sin resultados |
| `minCharsHint` | text | Line shown instead of the result count while the text is too short; the page shows every product. `{min}` is the fewest letters, e.g. "Escribe al menos {min} letras para buscar." | Pista: escribe más letras |
| `loadErrorText` | text | Line shown instead of the result count when the search could not be loaded in time; the page lists every product, e.g. "No pudimos cargar la búsqueda. Mostramos todos los productos." | Error de carga |
| `relevanceLabel` | text | Name of the first sort option while a text is searched (best match first), e.g. "Relevancia". With no text that option keeps its name on the Tienda page. | Orden: relevancia |

### `info.yaml` (`template: "info"`) (the words around the information pages)

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `homeLabel` | text | First item of the breadcrumb: the home page, e.g. "Inicio". | Inicio (migas) |
| `breadcrumbLabel` | text | Accessible name of the breadcrumb, e.g. "Ruta de navegación". | Accesible: ruta |
| `askTitle` | text | Heading of the box with the WhatsApp button. | Caja de dudas: título |
| `askText` | text | Line under that heading. Placeholders: the store values. | Caja de dudas: texto |
| `askLabel` | text | Text of the WhatsApp button. | Caja de dudas: botón |
| `askMessage` | text | Text the WhatsApp chat opens with. Placeholders: the store values. | Caja de dudas: mensaje |
| `moreTitle` | text | Heading of the list of the other information pages. | Lista de otras páginas: título |

---

## Settings

The settings are one collection, `settings`: one YAML file per group in `src/content/settings/`, read on each render through `src/lib/settings` (D14). Each file starts with `kind`, the group's name, which the schema uses to pick the group (`src/lib/settings/schema.ts`; each group's fields are in `src/lib/settings/schemas/<kind>.ts`, for example `store.ts` and `nav-drawer.ts`, and the helpers they share are in `src/lib/settings/shared.ts`). Keep `kind` as it is: the file name must equal it. All keys are required, except the hidden texts and switches with a default listed under "Fields left out of the forms", and every key is a text or a number unless the table says otherwise (the `analytics` group is the exception: every key is optional; so are `address`, `hours`, `tiktok`, `instagram`, `linktree`, `location`, `mapEmbedUrl` and `reviewUrl` of `store`, `phone` of `whatsapp` and the two verification tokens of `site`, as their rows say).

The set of groups is fixed too: the eleven below, each named after its file, with `analytics` the only one that may be absent. A settings file with any other name fails every full build, with a message in Spanish and English that names the file; delete it. A missing required group also fails the build.

In the CMS each file is a document of the `settings` collection, so its form has a field per key, with validation before save. Components read a group with `getSettings(kind)`, or `getStore()` and `getWhatsApp()`.

### To change X, edit Y

Each business fact is written once. Edit the file in this table, and the site, the structured data and the web manifest follow. A test fails when a source file types the phone, the address, the hours, the map link or a social link out instead of reading it from the settings.

| To change | Edit | Where it shows |
| --- | --- | --- |
| The business phone | `store.yaml` `phone` | The contact phone card (`tel:` link and displayed number), the structured data `telephone`; also receives the WhatsApp orders unless `whatsapp.yaml` names another number |
| The WhatsApp order number | `whatsapp.yaml` `phone` (leave empty to use the store's phone) | The WhatsApp card, every `wa.me` link, the cart and the order messages |
| The address | `store.yaml` `address` (with `city`, `locality` and `mapEmbedUrl`: they change together) | Footer, contact address card, "Cómo llegar" button, structured data |
| The opening hours | `store.yaml` `hours` | Contact hours card, footer contact column, structured data (when the line has the shape the structured data reads) |
| The social accounts | `store.yaml` `tiktok` and `instagram` (a handle and a link, both or neither); `linktree` is shown nowhere yet | Footer, contact cards, the home social section, structured data (`sameAs`) |
| The map pin and "Cómo llegar" | `store.yaml` `location` (`lat`, `lng`: right-click the pin in Google Maps and copy). Empty: `mapEmbedUrl` and the address search | The map on the contact page, the "Cómo llegar" button (directions to the pin), structured data (`geo`) |
| The map (without a location) | `store.yaml` `mapEmbedUrl` (with the address and city) | The map on the contact page, when `location` is empty |
| The store name | `site.yaml` `name` | Every text that writes `{store}`, the logo text, the web manifest |
| The city in copy | `store.yaml` `city` | Every text that writes `{city}`: the site description, the share image text, the contact description and map text, the web manifest description |
| The web manifest | `site.yaml` `name` and `store.yaml` `city`, `countryCode` (no file of its own) | `/site.webmanifest`, which the browser reads for the install prompt. It is built with the site from those fields; the icons are in `public/`, and the colours are read from `src/styles/theme.css` (`src/lib/seo/manifest.ts`, `src/lib/seo/brand.ts`) |

A store may lack the address, the hours, each social account, the Linktree link and the map. Empty or missing (the CMS removes the key when its field is emptied) means not set: the site leaves out the block, card, link or line that would show it, with no empty heading or separator left behind. That covers the contact cards, the contact map, the footer's contact column and social links, the home social section (hidden when neither account exists) and the structured data (`geo`, `openingHours`, `sameAs` and the street). The map section appears only with a `location` or a `mapEmbedUrl`, and the address links to it only then. The phone and the WhatsApp number stay required.

The delivery promises ("Mismo día en Quito") are written as copy, not as the address: they are a delivery policy.

### `store.yaml`: the store's data (`kind: "store"`)

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `city` | text | City line of the footer and the contact block; also what the placeholder `{city}` shows in copy. Address, city, locality and map location change together. | Ciudad |
| `locality` | text, optional | The city alone (for example `Quito`), which Google and maps read as part of the store address (`addressLocality` in the structured data); empty uses `city`. Nothing on the site shows it. Address, city, locality and map location change together. | Localidad para buscadores |
| `countryCode` | text, optional | Two-letter country code in capitals (`EC`), which Google and maps read as part of the address (the structured data) and which the web manifest adds to the store name. No page shows it. | Código de país |
| `phone` | text | The business phone: digits only, country code first (593…, not 09…), 8 to 15 digits (`593963744467` is the demo number). Shown on the contact phone card (as `0963744467`, with a `tel:` link) and in the structured data for search engines. Also receives the WhatsApp orders, unless `whatsapp.yaml` names another number. | Teléfono de la tienda (solo dígitos, con código de país) |
| `address` | text, optional | Street address, in the footer and the contact block. Empty or missing: the address card and the footer address are left out, and the structured data has no street. Address, city, locality and map location change together. | Dirección |
| `hours` | text, optional | Opening hours line, in the contact block of the footer and on the contact page. Empty or missing: the hours card and the footer line are left out, and the structured data has no hours. | Horario |
| `tiktok.handle` | text, optional | TikTok handle, as shown. The account shows only with both `handle` and `url`. | Usuario de TikTok |
| `tiktok.url` | text, optional | TikTok profile link (https only). Empty or missing: the TikTok card on the contact page, its footer link, its card on the home page and its structured data are left out. | Enlace de TikTok |
| `instagram.handle` | text, optional | Instagram handle, as shown. The account shows only with both `handle` and `url`. | Usuario de Instagram |
| `instagram.url` | text, optional | Instagram profile link (https only). Empty or missing: the Instagram card on the contact page, its footer link, its posts and buttons on the home page and its structured data are left out. | Enlace de Instagram |
| `linktree` | text, optional | Link page URL (https only). Nothing on the site shows it yet: empty changes nothing. | Enlace de Linktree |
| `freeShippingThreshold` | number, optional | Subtotal in dollars from which shipping is free; 0 means always free. Empty or missing (also `""` or an empty group): the store has no free shipping, see **A store without free shipping or card surcharge** below. | Envío gratis desde |
| `cardSurchargePct` | number, optional | Card surcharge in percent, 0 or more. The site only writes it where a text puts `{surcharge}`. Empty or missing (also `""` or an empty group): no surcharge, see below. | Recargo con tarjeta (%) |
| `healthDisclaimer` | text, optional | Health notice at the bottom of every page, in the footer. Empty or missing: the footer shows nothing there. | Aviso de salud |
| `businessLine` | text, optional | What the store sells, in a few words, lower case, no final period. The web manifest's description reads "Tienda en línea de {name}: {businessLine}, {city}." Empty or missing: only the name and the city. | Qué vende la tienda |
| `orderPrefix` | text, optional | The letters the order reference starts with: 1 to 6 capitals or digits (`MAD` gives `MAD-MMDD-XXXX`). Empty or missing: the reference starts with the date. Orders already saved keep their reference. | Letras del código de pedido |
| `location` | object, optional | Map location of the store: `lat` (number, -90 to 90) and `lng` (number, -180 to 180), copied from Google Maps (right-click the pin). With it, the contact map puts its pin on that point, "Cómo llegar" opens the route to it, and the structured data gets `geo`. Both `lat` and `lng`, or neither. Empty or missing: the map uses `mapEmbedUrl` and the button searches the address (with no address either, the button is left out). Its help text is the CMS label. | Ubicación en el mapa (opcional) |
| `mapEmbedUrl` | text, optional | Map embed link: the `src` of the map iframe (https only). It names the coordinates of the store (`https://www.google.com/maps?q=<latitude>,<longitude>&output=embed`, no key), so the map shows a pin on that exact point and not a name search. Used only when `location` is empty. Empty or missing, with no `location`: there is no map section, and no "Cómo llegar" button (the address does not link to a map then). Address, city, locality and map location change together. | Enlace del mapa |
| `reviewUrl` | text, optional | Link where customers leave a Google review (https only). The QR code and the follow-up message that use it are offline, so nothing on the site shows it yet. Empty or missing: not set. | Enlace para dejar una reseña |

**A store without free shipping or card surcharge.** The two values are independent. Without `freeShippingThreshold` the site leaves out, on its own, the free-shipping badges (product cards, product page, shop and category headers), the cart's free-shipping bar, the empty cart's `emptyLine2` and the free-shipping line of the WhatsApp message (`shippingFreeNote`); the message and the cart still say `shippingPendingNote` and `shippingPendingValue`. Those four texts (`freeShippingBadge` in `product.yaml` and `collection.yaml`, `emptyLine2`, `shippingFreeNote`) may keep their `{threshold}`. Every other page or settings text that names `{threshold}` or `{surcharge}` while its value is not set stops the build (and the CMS preview) with a message naming the file and the field. A promise written in plain words ("Envío gratis") is not detected: review the copy.

The home and contact pages also describe the store to search engines and maps as a schema.org `Store` (JSON-LD, `src/lib/seo/local-business.ts`). It is built from these settings, not from fields of its own: the name (`site.name`), the site address, the logo, the phone (`phone` of `store.yaml`, the business phone, written `+593…`; not the WhatsApp order number), the address (`address`, and `locality` or else `city`, and `countryCode`), `location` (as `geo`, the coordinates, when set), `instagram.url` and `tiktok.url` (as `sameAs`). `hours` becomes `openingHours` (`Mo-Fr 09:00-17:00`) only when it has exactly the shape `Lunes a viernes, 9:00 a 17:00` (one day or one range of days, then one time range); any other text is left out of the JSON-LD, never guessed, and still shows on the page. A field the settings do not have is left out, and so is an empty `address`, `hours` or `location`, or a social account without both its handle and its link. After a deploy, check the page with Google's Rich Results Test.

### `whatsapp.yaml`: WhatsApp checkout (`kind: "whatsapp"`; the default checkout, `CHECKOUT_PROVIDER=whatsapp`)

Every text here also takes `{store}`, besides the placeholders its row names.

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `phone` | text, optional | The WhatsApp number that receives the orders: digits only, country code first (593…, not 09…), 8 to 15 digits. Leave empty to use the store's phone (`store.yaml` `phone`): empty and missing both mean "use the store's". Every WhatsApp link is built from the resolved number (`resolveWhatsAppPhone`). A preview build (a branch other than `main`) uses the test number `593986424406` instead, which is a constant in code (`TEST_WHATSAPP_PHONE`); a build of `main` fails if this resolves to it. | Número de WhatsApp (opcional) |
| `header` | text | First line of the order message. Placeholder: `{store}`, the store name. | Saludo |
| `orderRefTemplate` | text | Line after the header of a cart order, with its reference (`PREFIX-MMDD-XXXX`, the prefix being `orderPrefix` of `store.yaml`). Placeholder: `{ref}`. May be empty: the message then has no reference line. | Línea del pedido |
| `orderStatusTemplate` | text | First line of the message that asks about a past order (from the cart's recent-orders list); it says the order is not a new one. Placeholders: `{store}`, the store name, `{ref}`, the order reference, `{date}` (`dd/MM`) and `{time}` (`HH:mm`), local time of when it was sent. | Mensaje de consulta de pedido |
| `orderStatusDetailHeading` | text | Line above the items in that message, with one blank line above it. May be empty: the items then follow the first line directly. | Encabezado del detalle |
| `greetingTemplate` | text | Opening text of the WhatsApp button on the home page. Placeholder: `{store}`, the store name. | Saludo del botón de inicio |
| `lineTemplate` | text | One line per item. Starts with `- ` (a list item in WhatsApp) and ends with the code. Placeholders: `{qty}` `{title}` `{variant}` `{sku}` `{unitPrice}` `{lineTotal}`. | Línea de producto |
| `lineTemplateNoVariant` | text | Same, for products without variants (no `{variant}`). Starts with `- ` and ends with the code. | Línea de producto sin variante |
| `totalTemplate` | text | Total line; `{total}` is the order total. | Línea del total |
| `shippingFreeNote` | text | Shipping line when the subtotal reaches the threshold. Placeholder: `{threshold}`. | Envío gratis |
| `shippingPendingNote` | text | Shipping line below the threshold. Also the line of every order when the store has no free shipping. | Envío pendiente |
| `contactTemplate` | text | Message from the contact form when the person types a name. Placeholders: `{store}` `{name}` `{message}`. | Mensaje de contacto |
| `contactTemplateNoName` | text | Message from the contact form when the name is left empty (the same message without the "Soy {name}." sentence). Placeholders: `{store}` `{message}`. | Mensaje de contacto sin nombre |
| `offersTemplate` | text | Message that opens in WhatsApp when the offers button is tapped. Placeholder: `{store}`, the store name. | Mensaje de ofertas |
| `footer` | text | Last line of the order message; may be empty. | Despedida |
| `missingPhoneMessage` | text | Error shown in place of the checkout link when no number is set. | Aviso sin número |

### `site.yaml` (`kind: "site"`)

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `name` | text | Store name, written once here. Other copy names it with the placeholder `{store}`; the footer shows it as the logo text. | Nombre de la tienda |
| `titleSeparator` | text | Goes between the page name and the store name in the browser tab: "Nosotros — BioFitPro". | Separador del título |
| `defaultTitle` | text | Browser-tab title of the home page and of pages that set none. Placeholder: `{store}`. | Título de la página de inicio |
| `defaultDescription` | text | Search and share text of pages that set none. Placeholder: `{city}`, the store city. | Descripción por defecto |
| `shareImageAlt` | text | Text that describes the default share image (`src/assets/site/share-image.jpg`), for screen readers and link previews. Placeholder: `{city}`, the store city. | Texto alternativo de la imagen para compartir |
| `newTabHint` | text | Hint, with its parentheses, that screen readers hear after the text of a link that opens in a new tab (the Button with `external`, the footer's WhatsApp, Instagram and TikTok links, and the contact cards). It is not shown on the page. | Aviso de pestaña nueva |
| `googleSiteVerification` | text, optional | Google Search Console verification: only the token (the `content` of the `google-site-verification` tag), with no spaces, quotes or angle brackets. When set, every page carries the tag. Empty or missing: no tag (verifying through DNS needs none). | Verificación de Google Search Console |
| `bingSiteVerification` | text, optional | Bing Webmaster Tools verification: only the token (the `content` of the `msvalidate.01` tag), same format. When set, every page carries the tag. Empty or missing: no tag. | Verificación de Bing Webmaster Tools |

### `announcement.yaml` (`kind: "announcement"`): the bar above the header

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `text` | text | Text of the bar. `*word*` is drawn in the accent color. Placeholder: `{threshold}`, the free-shipping threshold. | Anuncio |
| `phoneText` | text (optional) | Shorter line shown on phones only, where the bar must fit one line. `*word*` is drawn in the accent color. Placeholder: `{threshold}`. Empty or missing: phones show `text`. | Anuncio en el teléfono |
| `show` | yes/no | Shows the bar above the header. On by default: a missing value also shows it. Off: no bar is drawn and the page starts at the header. | Mostrar barra |

### Links in the menus

The main menu (`header.yaml`, `nav`) and the help column (`footer.yaml`, `help`) are lists of links, each with a text (`label`) and an address (`href`), the same link group as the page buttons. Editors add, remove and move the items; the desktop and phone menus both take the list.

- **Addresses.** A path of the site (`/nosotros/`, starting with one slash) or a full `https://` address. The form refuses any other form. A full address opens in a new tab, with the usual hint for screen readers. A page's path may be typed with or without its final slash (`/contacto` or `/contacto/`), by one rule everywhere: the menu and the help list draw it with the slash, so the current page is marked and the host does not redirect; the query and the anchor stay after it. A file, a path whose last part has a dot (`/search-index.json`), is kept as written.
- **Anchors.** `/#name` goes to that element when the home page draws it: a visible section, or a visible question with that anchor. Any other `/#name` (a hidden section or question, a question with no anchor, a missing id) goes to `/#preguntas`. A link to a path with an anchor (`/contacto/#mapa`) is kept as written. An anchor never stops a publish.
- **Combos.** An item to `/tienda/combos/` shows only when the catalog has a combo.
- **Publish check.** The sitemap endpoint (`src/pages/sitemap.xml.ts`) checks the links once per build, against the pages the build writes. A path that is no page stops the publish, with a message in Spanish and in English that names the item and the address (for example `/no-existe/`). A link to a hidden category stops it too, with a message that names the category (see "Hidden categories"). The same check covers every page copy (`src/content/pages/*.yaml`). The value of an `href` field (every button, card and link of a page) that is a path of the site (`/nosotros/`, `/contacto`) and names no page stops the publish, with or without its final slash. Any other text of the copy is checked only for a catalog address (`/tienda/<handle>/`, `/producto/<handle>/`, `/info/<name>/`), so a text such as `/mes` is not a link and passes. A link to a hidden product or category, or to `/tienda/combos/` in a catalog with no combo, stops the publish too. Copy and text links are drawn as written, so one typed without its final slash is drawn without it and the host redirects it. The message names the file (`pages/home`), the address and, for a hidden one, its name. A category with no product on sale keeps its page, so a link to it passes. Information pages count as pages when shown: a link to a hidden one (from the menu, the help list or page copy, or from the text of another page) names it, and a copy text that is `/info/<name>/` with no such page stops the publish. In the text of each shown information page (`src/content/info/*.md`), every link to a path of the site is checked, not only catalog addresses: it must be a page, category or product the build writes. The message names the file (`info/<name>`). Links to other sites, `mailto:`, `tel:` and `#…` on the same page are not checked. The check is not in the header, the footer or the pages, so the page on screen in the CMS preview stays while an address is half typed, and it saves. It runs in every build, preview builds included, because the CMS checks a publish with a preview build. So a preview rebuilt while a wrong link is saved fails too: the last good preview keeps serving and the message names the link.
- **Width.** The main links show from the narrowest width the menu fits: 821 px (the nav breakpoint), else 1024 px, else 1200 px. Below that width the links are hidden and the menu button opens the drawer; the WhatsApp button, the search, the theme toggle and the cart stay as they are. The header switches at that width through the classes in `Header.astro` (`SWITCH`), each written out in full.
- **How a menu fits.** `linkWidthOf` in `src/lib/site/menu-width.ts`: for the labels, `4 px` per link, `8 px` per character (spaces included), `11 px` per capital letter, and the gaps between links must fit the room the header leaves at the width, less 8 px. Measured with Chromium on the header: the room is 386 px at 821 px (gap 12 px) and 442 px at 901 px (gap 28 px, the tighter check for the 821 tier), 549 px at 1024 px and 725 px at 1200 px. Today's menu (five links, 34 characters, five of them capitals) needs about 355 px of the 386 px at 821 px. A capital counts above the widest one measured (10.8 px), so an all-caps menu moves to the next width. A lowercase letter counts as 8 px, and a wide one (`M`, `W`) can exceed that, so check a menu at the edge of its width before publishing it. Both stores share one link font (Manrope 600, 15 px), and 150 real labels of the catalog and the menus average about 7.2 px per lowercase letter. Lowering the count to 7.6 px was measured and refused: menus of short names that fit by the estimate ran up to 1.7 px past the margin (105 of about 126,000 random menus, most with a repeated name; with distinct names, 1 of about 123,000, by 0.7 px). The same sample at 8 px had no overflow, so the count stays 8.
- **Too long.** A menu that fits no width stops the publish, with a message in Spanish and in English: shorten a text or remove an item. The check runs in the sitemap endpoint, like the link check, and a CMS preview build skips it, so a half-typed label does not blank the CMS preview; the header draws from the widest width meanwhile.
- **Sizes.** The menu has 1 to 8 links (`MAX_MENU_LINKS`), so an editor can add to today's five. Eight links fit only when their letters are few: a menu that fits no width stops the publish, as above. The help list may be empty, and then its column is not drawn.

### `header.yaml` (`kind: "header"`)

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `nav` | list of link, 1 to 8 | The main menu, in the order the links show. Desktop and phone menus both take this list. Add, remove or move a link in the list. If they do not fit a medium-sized screen, the menu button shows there instead. A link to `/tienda/combos/` shows only when the catalog has a combo. The limit of 8 is `MAX_MENU_LINKS` in `src/lib/settings/schemas/header.ts`; long names may not all fit, and then the publish says so. Whether the links fit the desktop bar depends on their letters, and is decided at publish: from 821 px, else 1024 px, else 1200 px, else the publish stops. See "Links in the menus" below. | Menú principal (each one: Enlace) |
| `nav[].label` | text | Text of the link. | Texto |
| `nav[].href` | text | Where it goes: a path of the site (`/nosotros/`) or a full `https://` address. A full address opens in a new tab. A path must be a page the build writes, with or without its final slash, or the publish stops. | Enlace |
| `whatsappLabel` | text | Label of the WhatsApp button. | Botón de WhatsApp |
| `skipLabel` | text | Label of the link that jumps past the header to the page content; it shows only when it has keyboard focus. | Enlace: saltar al contenido |
| `aria.logo` | text | Screen-reader name of the logo link. Placeholder: `{store}`. | Accesible: logo |
| `aria.nav` | text | Screen-reader name of the main menu. | Accesible: menú principal |
| `aria.cart` | text | Screen-reader name of the cart button. | Accesible: carrito |
| `aria.menu` | text | Screen-reader name of the menu button on small screens. | Accesible: menú |
| `theme.toLight` | text | Screen-reader name of the theme button while the page is dark. | Accesible: modo claro |
| `theme.toDark` | text | Screen-reader name of the theme button while the page is light. | Accesible: modo oscuro |

### `footer.yaml` (`kind: "footer"`)

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `tagline` | text | Line under the logo. | Lema |
| `whatsappButton` | text | Label of the WhatsApp button. | Botón de WhatsApp |
| `shopTitle` | text | Heading of the shop column. | Título: tienda |
| `shopAllLabel` | text | Link under the shop links on the phone, to the whole shop. | Enlace: ver toda la tienda |
| `helpTitle` | text | Heading of the help column. | Título: ayuda |
| `help` | list of link, may be empty | Links of the help column, in the order they show. Empty, or the key left out (a cleared field the CMS drops): the column is not drawn. The same rules as the menu links (`header.yaml`, `nav`): a link to a question of the home page (`/#faq-pagos`) opens it when the home page shows it, and goes to the questions otherwise. | Enlaces de ayuda (each one: Enlace) |
| `help[].label`, `help[].href` | text | Text and address of a help link, as `nav[].label` and `nav[].href`. | Texto, Enlace |
| `contactTitle` | text | Heading of the contact column. | Título: contacto |
| `whatsappLabel`, `instagramLabel`, `tiktokLabel` | text | Captions before the WhatsApp number and the social handles. | Etiquetas de contacto |
| `legalLine` | text | Legal line at the bottom. Placeholders: `{year}`, `{store}`. | Línea legal |

### `nav-drawer.yaml` (`kind: "nav-drawer"`): the menu on small screens

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `ariaDrawer` | text | Screen-reader name of the menu panel. | Accesible: menú |
| `ariaNav` | text | Screen-reader name of the menu links. | Accesible: navegación |
| `ariaClose` | text | Screen-reader name of the close button. | Accesible: cerrar |
| `cartLabel` | text | Label of the menu button that opens the cart. | Botón: carrito |

### `cart.yaml` (`kind: "cart"`): the cart drawer

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `title` | text | Heading of the cart drawer. | Título del carrito |
| `ariaDrawer` | text | Screen-reader name of the cart drawer. | Accesible: carrito |
| `clearLabel` | text | Label of the button that empties the cart. | Vaciar |
| `ariaClear` | text | Screen-reader name of the empty-cart button. | Accesible: vaciar |
| `ariaClose` | text | Screen-reader name of the close button. | Accesible: cerrar |
| `ariaRemove` | text | Screen-reader name of the remove button of a line. Placeholder: `{title}`. | Accesible: quitar |
| `ariaDecrease`, `ariaIncrease` | text | Screen-reader names of the minus and plus buttons of a line. Placeholder: `{title}`. | Accesible: restar · Accesible: sumar |
| `undoRemoved`, `undoCleared`, `undoLabel` | text | The line shown after a product is removed (placeholder: `{title}`) or the cart is emptied, and its undo button. It goes with the next cart change or when the cart closes. A missing value falls back to the Spanish default. | Producto quitado · Carrito vaciado · Deshacer |
| `priceChanged`, `itemRemoved` | text | The note in the cart after the check against today's catalog: a saved product has a new price (placeholders: `{title}`, the product and its flavor, and `{price}`), or sold out or is gone and was taken out (placeholder: `{title}`). It stays until the cart is opened again or the order is sent. A missing value falls back to the Spanish default. | Aviso de precio nuevo · Aviso de producto agotado |
| `emptyLine1` | text | Heading of an empty cart, under the icon. | Carrito vacío (título) |
| `emptyLine2` | text | Line under the heading of an empty cart. Placeholder: `{threshold}`. Not shown when the store has no free shipping. | Carrito vacío (envío gratis) |
| `emptyButtonLabel` | text | Label of the button of an empty cart that goes to the shop. The first four categories show under it as chips. | Carrito vacío (botón) |
| `freeShippingDone` | text | Free-shipping bar once the subtotal reaches the threshold. | Envío gratis (barra) |
| `freeShippingRemaining` | text | Free-shipping bar below the threshold; keep it short, it shares one line with the bar on a phone. Placeholder: `{remaining}`, the money still missing. | Faltan para envío gratis |
| `unitPriceLabel` | text | Price of one unit, shown lighter after the name of a line with two or more units, only when it fits on the name's last line (measured in the browser; otherwise it is left out). Placeholder: `{price}`, for example `$24.99`. | Precio por unidad |
| `showSubtotal` | yes/no | Show the Subtotal row above Shipping and Total. Off by default: shipping is not added to the total, so Total is the same amount. | Mostrar subtotal |
| `showPaymentNote` | yes/no | Show the payment note right under the Total. Hidden on the sent screen with the rest of the totals. | Mostrar nota de pago |
| `subtotalLabel` | text | Label of the subtotal. | Subtotal |
| `shippingLabel`, `shippingFreeValue`, `shippingPendingValue` | text | Label of the shipping row, and its value from the threshold on and below it. | Envío · Gratis · Se confirma por WhatsApp |
| `totalLabel` | text | Label of the total. | Total |
| `checkoutLabel` | text | Label of the checkout button (WhatsApp). | Botón finalizar compra |
| `continueLabel` | text | Label of the button that closes the cart and keeps shopping. | Seguir comprando |
| `paymentNote` | text | Payment note under the Total, in small print (shown when `showPaymentNote` is on). Placeholder: `{surcharge}`, the card surcharge in percent (from `store.yaml`). | Nota de pago |
| `checkoutPreparing` | text | Button text while a hosted checkout loads. | Preparando pago |
| `checkoutFailedPrefix` | text | Text before the error when the checkout fails. | Prefijo de error |
| `checkoutUnavailable` | text | Message when no checkout is connected. | Sin checkout |
| `sentTitle` | text | Title shown in the cart once the order has been sent to WhatsApp, next to a small check icon. | Pedido enviado: título |
| `sentSummaryMore` | text | Line under the first three lines of the order summary on the sent screen, when the order has more lines. Placeholder: `{count}`, how many lines are not listed. | Pedido enviado: y N más |
| `sentBody` | text | Text under the order summary once the order has been sent. | Pedido enviado: texto |
| `sentReopenLabel` | text | Label of the button that opens WhatsApp again with the same order message. | Abrir WhatsApp de nuevo |
| `sentRestoreLabel` | text | Label of the small link, directly under the sent text, that puts the sent order back in the cart. | Recuperar mi carrito |
| `ordersHeading` | text | Text of the one row, a button, that opens the table of earlier orders under the cart buttons; the table is closed when the cart opens. The table lists the newest three orders (each kept 24 hours), one row each with the reference, the time and the status link; on the sent screen the order just sent is not listed. Placeholder: `{count}`, how many orders there are. | Pedidos anteriores |
| `orderStatusLabel` | text | Label of the link on each row of the earlier orders; it opens WhatsApp with a message that asks about that order and says it is not a new one. | Consultar pedido |
| `ariaOrderStatus` | text | Accessible name of each order-row link. Placeholder: `{ref}`, the order reference. | Consultar pedido por WhatsApp |

### `product-card.yaml` (`kind: "product-card"`): the product card

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `addLabel` | text | Visible text of the quick-add pill on a card, before the plus icon, e.g. "Agregar". A sold-out card shows `badges.agotado` instead. | Texto de agregar |
| `chooseFlavorLabel` | text | Visible text of the pill that opens a product with flavors, before the arrow icon, on a wide card, e.g. "Elegir sabor". | Texto de elegir sabor |
| `chooseOptionLabel` | text | The same for a product whose variants are options (`variantKind` `option`), e.g. "Elegir opción". | Texto de elegir opción |
| `chooseShortLabel` | text | The same on a narrow card (two columns on a phone), e.g. "Elegir". | Texto de elegir corto |
| `ariaAdd` | text | Screen-reader name of the add button. Placeholder: `{title}`, the product name. | Accesible: agregar |
| `ariaChoose` | text | Screen-reader name of the link to a product with choices (it opens the product page). Placeholder: `{title}`. | Accesible: elegir opciones |
| `ariaSoldOut` | text | Screen-reader name of a sold-out product. Placeholder: `{title}`. | Accesible: agotado |
| `fromLabel` | text | Word before the price when the options cost more than the lowest price, e.g. "Desde". | Precio desde |
| `brandFallback` | text, optional | Brand line of a card whose product has no brand (a combo). Default `"{store}"`, so the card shows the store name. Placeholder: `{store}`, the store name. Empty: the line stays empty. The product page and its structured data never use it. | Marca de respaldo |
| `badges.combo`, `.oferta`, `.envio`, `.agotado` | text | Labels of the badges on the product photo. | Insignias |
| `counts.flavor`, `.option`, `.product` | group | Counts in the line under a product name (flavors, options) and on the category tiles (products). Each has `one` and `many`; `{n}` becomes the number. | Conteos |
| `counts.more` | text | Text after the first products of a combo on its card, with how many are left out, e.g. "+{n}" (the card shows the first 3 products). | Combo: productos de más |
| `counts.*.one`, `counts.*.many` | text | Text for exactly one, and for any other number, e.g. "{n} sabor" and "{n} sabores". | Uno, varios |

The "Envío gratis" badge (`badges.envio`) appears on its own on products whose price reaches `freeShippingThreshold` in `store.yaml`; no product field sets it.

### `search.yaml` (`kind: "search"`): product search

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `openLabel` | text | Screen-reader name of the header button that opens the search. | Accesible: abrir búsqueda |
| `closeLabel` | text | Screen-reader name of the button that closes the search. | Accesible: cerrar búsqueda |
| `inputLabel` | text | Label of the search field, e.g. "Buscar productos". Screen readers read it; it may be hidden on screen. | Campo de búsqueda |
| `placeholder` | text | Hint text inside the empty search field, e.g. "Buscar producto o marca". | Texto del campo |
| `escHint` | text | Key hint on the search field that closes it, e.g. "Esc". | Atajo para cerrar |
| `ariaClear` | text | Screen-reader name of the button that empties the field. | Accesible: borrar búsqueda |
| `resultsLabel` | text | Screen-reader name of the list of results. | Accesible: resultados |
| `popularLabel` | text | Heading of the popular terms, shown while the field is empty, e.g. "Populares". | Título: populares |
| `categoriesLabel` | text | Heading of the category links, shown while the field is empty, e.g. "Categorías". | Título: categorías |
| `popular` | list of text (0 to 8) | Popular search terms, shown as buttons while the field is empty. Each is a non-empty text; the list may be empty. Examples: "proteína", "creatina". | Términos populares (each one: Término) |
| `emptyText` | text | Message when no product matches. Placeholder: `{q}`, the text the buyer typed, e.g. "No encontramos resultados para «{q}»." | Sin resultados |
| `resultCount` | group | Result count in the heading of the results. Each has `one` and `many`; `{n}` becomes the number. | Conteo de resultados |
| `resultCount.one`, `resultCount.many` | text | Text for exactly one, and for any other number, e.g. "{n} resultado" and "{n} resultados". | Uno, varios |
| `viewAllBaseLabel` | text | Text of the link to the full list before the number of results is known. No placeholder: the site swaps it for `viewAllLabel` once there are results, e.g. "Ver todos los resultados". A new or changed settings field needs the CMS bundle rebuilt. | Enlace: ver todos (sin cantidad) |
| `viewAllTopLabel` | text, optional | Link beside the result count, at the top of the results, to the full list. Shown only when more results match than the list holds. Left out or missing: the site uses `viewAllBaseLabel`. A new or changed settings field needs the CMS bundle rebuilt. | Enlace: ver todos junto al conteo |
| `viewAllLabel` | text | Link under the results to the full list. Placeholder: `{n}`, the number of results, e.g. "Ver todos los resultados ({n})". | Enlace: ver todos |
| `minCharsHint` | text | Hint shown while fewer letters than the minimum are typed. Placeholder: `{min}`, the minimum, e.g. "Escribe al menos {min} letras". | Pista: escribe más letras |

### `analytics.yaml` (`kind: "analytics"`): measurement, off until set

Every key is optional, and the file itself may be missing (the layer is then off). Nothing is measured unless the production build also has `ANALYTICS=on` (see [features.md](features.md), section 8). An empty value is the same as a missing one. IDs are checked against their format (the schema refuses a wrong one, and a wrong one that slips in switches its service off); an ID is public, as it is in every page that uses the service.

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `ga4Id` | text, optional | Google Analytics 4 measurement ID: `G-` and 6 to 14 capital letters or digits, e.g. `G-ABC123XYZ9`. Empty: Google Analytics stays off. | ID de Google Analytics 4 |
| `metaPixelId` | text, optional | Meta Pixel ID: 10 to 20 digits, e.g. `123456789012345`. Empty: the Meta Pixel stays off. | ID del Pixel de Meta |
| `tiktokPixelId` | text, optional | TikTok Pixel ID: 10 to 30 capital letters or digits, e.g. `ABCDEFGHIJ1234567890`. Empty: the TikTok Pixel stays off. | ID del Pixel de TikTok |
| `consentRequired` | yes/no, default `false` | When on, no service loads and no event is sent until the visitor consents. There is no banner yet, so leave it off until one exists. | Pedir consentimiento |

### `sku.json`: SKU format (a data file, not in the collection)

`src/data/settings/sku.json` stays a build-time data file: the content config and the commerce modules read it (`buildTimeFields` in the CMS). It is not a settings group and has no `kind`.

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `prefix` | text | The store's SKU prefix, e.g. `BFP`. Changing it invalidates every existing SKU. | Prefijo de SKU |
| `minDigits` | integer | Minimum digits of the SKU number, zero-padded (3 → `001`). | Dígitos del número |
