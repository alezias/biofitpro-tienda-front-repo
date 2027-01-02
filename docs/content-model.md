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
- **Generated tables.** Each table between a `<!-- content-model:… -->` mark is written from the schemas, with the English help, the Spanish label, the type, the requirement, the default and the hidden flag. After a change to a schema or a help text, run `npm run content-model`. The unit test `src/lib/content-model/tables.test.ts` fails while a table is out of date, and names that command. The text around the tables is written by hand.

**Notation.**
- **Type:** `text`, `number`, `integer`, `yes/no`, `image`, `money` (amount + currency), `link`
  (label + href), `group` (an object with fields of its own), `list of …`.
- **Paths:** a dot path is a field inside a group (`hero.title`); `[]` is each item of a list
  (`variants[].sku`).
- **Req.:** ✓ required; – optional.
- **Default:** what the site uses when the file leaves the field out. Blank: the field has no default.
- **Hidden:** yes when the CMS shows no field for it (see "Labels and help in the CMS").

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
  the currency and the ids of the catalog, the lines of the WhatsApp order, and the texts of the checkout's errors. The
  `Hidden` column of each table marks them. A test (`src/lib/cms-forms.test.ts`) checks that each hint names a field, that
  every field labelled "Accesible: …" has one, and that none hides a field a new product, category or list item needs.
- **Defaults.** A hidden text or switch may have a default in `src/lib/content-defaults.ts`, one object per document, and the
  tables show it in the `Default` column. A store file may leave such a field out: the default is used, and a value the file
  writes wins. A store in another language writes its own values in the files, or changes that file.
- **The `draft` switch.** The CMS shows `draft` as its "Mostrar en el sitio" switch, on when `draft` is off.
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
A field that the code fills also says which placeholders it takes, as the second argument: `text({ … }, ['threshold'])`; with none it takes none (see **Placeholders** below). Then run `npm run content-model`, which writes its row into the table. To add a message, add it to `messages` with both languages and raise it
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

<!-- content-model:products -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `title` | text | ✓ |  |  | Product name, as shown on the site. | Nombre |
| `images` | list of group | – | `[]` |  | Product photos; the first is the main one. | Fotos (each one: Foto) |
| `images[].src` | image | ✓ |  |  | Choose a photo from the site or upload a new one. | Imagen |
| `images[].alt` | text | – | `""` |  | Text that describes the image for screen readers and search engines. | Texto alternativo |
| `variants` | list of group (≥ 1) | ✓ |  |  | What the customer chooses from (size, flavor…). At least one. | Variantes (each one: Variante) |
| `variants[].title` | text | – |  |  | What the customer picks, e.g. "M" or "Chocolate". It can stay empty for a single variant; with two or more, each needs its own. | Nombre de la variante |
| `variants[].price` | money | ✓ |  |  | Price of this variant. | Precio de la variante |
| `variants[].available` | yes/no | – | yes |  | Whether it can be bought. Off: shown crossed out. Default on. | Disponible |
| `variants[].sku` | text | – |  |  | It can stay empty. If entered: the product's SKU, optionally with -SUFFIX (e.g. BFP-PRO-001-CHOC). | SKU de la variante |
| `variants[].id` | text | – |  | yes | Identifies the variant in the cart. It can stay empty: the site makes it from the file name and the variant name, and renaming the variant then changes it. Adding a second variant also changes the empty id of the first: a saved cart holding it then says it is no longer available. Never change a stored id once orders exist. | ID de la variante |
| `categories` | list of category (≥ 1) | ✓ |  |  | Categories the product is listed in. | Categorías (each one: Categoría) |
| `description` | text | – |  |  | Plain-text summary for search results and link previews. Empty: taken from the description text. | Resumen (buscadores) |
| `compareAtPrice` | money | – |  |  | Former price. Set and higher than the price: the product shows as on sale. | Precio anterior |
| `tags` | list of text | – | `[]` |  | Words for search and filters within a category, e.g. "vegan". | Etiquetas (each one: Etiqueta) |
| `order` | number | – |  |  | Position in listings: lower first. A new product, with no number, shows first until it gets one. Several without one: by file name. | Orden |
| `draft` | yes/no | – | no |  | A hidden product is not on the site (in no list or search, and with no page) and stays saved to show later. | Oculto |
| `brand` | text | – |  |  | Brand shown on the card and the product page, e.g. "Monverd". | Marca |
| `size` | text | – |  |  | Net content as printed on the label, e.g. "4 lb" or "120 softgels". | Contenido |
| `servings` | integer | – |  |  | Servings per package. | Porciones |
| `benefits` | list of text | – | `[]` |  | Benefits listed on the product page, one per item. | Beneficios (each one: Beneficio) |
| `includes` | list of text | – | `[]` |  | Items of a combo, in order. | Incluye (combos) (each one: Producto) |
| `isCombo` | yes/no | – | no |  | Marks a combo: the combo badge, the Combos page and "Combos listos". | Es combo |
| `promo` | text | – |  |  | Offer label shown as an orange pill, e.g. "3 x $50.00". | Promoción |
| `variantKind` | choice: flavor, option | – | `flavor` |  | What the variants are: "flavor" (sabores) or "option" (presentations and other choices). | Tipo de variantes |
| `reviewNote` | text | – |  | yes | INTERNAL, never shown on the site. A note for editors, e.g. a catalog discrepancy to check. | Nota de revisión (interna) |
| `catalogPage` | integer | – |  | yes | INTERNAL, never shown on the site. The page of the source (PDF) catalog this product is on. | Página del catálogo (interna) |
| `sku` | text | – |  |  | It can stay empty. If entered: &lt;PREFIX&gt;-&lt;CATEGORY CODE&gt;-&lt;NUMBER&gt;, e.g. BFP-PRO-001. Unique. | SKU |
| `id` | text | – |  | yes | Internal id. Optional: defaults to the file name, which is also the URL handle. | ID interno |

<!-- /content-model:products -->

**More on these fields:**

- `images[].src`: a file under `src/assets/` (local) or a URL (Shopify).
- `variants[].title`: left empty on the only variant, it is `Default` (not shown).
- `variants[].sku`: with no product SKU stored, a stored variant SKU keeps the format and the category code on its own. Left empty: the product's SKU for the only variant, else the variant id.
- `variants[].id`: left empty, it is the file name for the only variant, else the file name plus the variant's title as a slug (`whey-vainilla`). Renaming such a variant changes its id, and so does adding a second variant to a product whose only one has no stored id: a cart that holds it says the product is no longer available. Two variants of a product with the same id stop the build.
- `categories`: optional with Shopify.
- `sku`: left empty (Shopify fills its own), it is the file name. A stored one must be unique in the catalog and use the `skuCode` of one of the product's categories. `npm run sku:next -- <CODE>` gives the next free one.
- The Markdown text below the fields is the description on the product page (paragraphs, lists, bold).

Two more fields come only from a catalog source that sends them (Shopify, see [catalog-sources.md](catalog-sources.md)). A local product has neither: the CMS form shows no price, and a `price` line in a local file fails the build. Its price is the lowest variant price, the available variants first (all variants if none is available).

<!-- content-model:products-shopify -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `descriptionHtml` | text | – |  |  | Description as HTML, filled by Shopify. Local products use the Markdown text below the fields. | Descripción HTML (Shopify) |
| `price` | money | – |  |  | Shopify only: the price its catalog sends. A local product stores none: its price is the lowest variant price. | Precio |

<!-- /content-model:products-shopify -->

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

<!-- content-model:categories -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | text | – |  | yes | Internal id. Optional: defaults to the file name, which is also the URL handle. | ID interno |
| `title` | text | ✓ |  |  | Category name, as shown on the site. | Nombre |
| `description` | text | – | `""` |  | Short text under the category title. | Descripción |
| `image` | group | – |  |  | Picture of the category on the home page. | Imagen |
| `image.src` | image | ✓ |  |  | Choose a photo from the site or upload a new one. | Imagen |
| `image.alt` | text | – | `""` |  | Text that describes the image for screen readers and search engines. | Texto alternativo |
| `skuCode` | text | – |  |  | Code of the category in product SKUs (2–5 capitals or digits, e.g. PRO). Its products must use it. | Código para SKU |
| `order` | number | – |  |  | Position in listings: lower first. | Orden |
| `draft` | yes/no | – | no |  | A hidden category is not on the site: in no list, footer, search, home tile or sitemap, and with no page (only the CMS preview shows its page). Its products stay on sale in Tienda and in search, and their pages leave the category out of the path. A menu or button link to it stops the publish. | Oculto |
| `accent` | choice: default, accent-1, accent-2, accent-3 | – | `default` |  | Color of the category tile on the home page: "default" (the store color) or one of the three accent colors of the theme: "accent-1", "accent-2" or "accent-3". | Color de acento |
| `icon` | choice: dumbbell, bolt, flame, curves, capsule, heart, shield, smile, leaf | – | `leaf` |  | Icon of the category tile on the home page: dumbbell, bolt, flame, curves, capsule, heart, shield, smile or leaf. | Ícono |

<!-- /content-model:categories -->

**More on these fields:**

- `image.src`: a file under `src/assets/`, or a URL from Shopify.
- `skuCode`: the build checks that the category's products use it.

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

<!-- content-model:info -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `title` | text | ✓ |  |  | Heading of the page. Words between asterisks are emphasized, e.g. "Envíos y *entregas*". {store}, the store name, works here but not in the text of the page, where it would show as typed. | Título |
| `summary` | text | ✓ |  |  | Line under the heading; also the search-result text when SEO is empty. {store}, the store name, works here but not in the text of the page, where it would show as typed. | Resumen |
| `draft` | yes/no | – | no |  | A hidden page is not on the site: it has no address and is not in the sitemap or in "More help" (only the CMS preview shows it). Showing it does not add it to the footer: add the link to the help list in the footer settings. A link to a hidden page stops the publish. | Oculto |
| `order` | number | – |  |  | Position in "More help": lower first. A page with no number shows first; several without one, by file name. | Orden |
| `meta` | group | – |  |  | Search engines and link previews. Empty: the title and the summary. | SEO |
| `meta.title` | text | – |  |  | Page name in the browser tab and search results. The site adds the separator and the store name. Empty: the page title. | Título SEO |
| `meta.description` | text | – |  |  | Search-result and link-preview text. Empty: the summary. Placeholders: {store}, the store name. | Descripción SEO |

<!-- /content-model:info -->

**More on these fields:**

- `title`, `summary`, `meta.title`, `meta.description`: the placeholders `{store}`, `{city}`, `{threshold}` and `{surcharge}`.
- The Markdown text below the frontmatter is the text of the page: headings, lists, bold and links. A level 1 heading is shown as level 2. No placeholders here: `{store}` would show as typed.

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

<!-- content-model:shared -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | choice | ✓ |  |  | Which page this file is the copy of. Set when the file is created; do not change it. | Tipo de página |
| `meta` | group | ✓ |  |  | Search engines and link previews. | SEO |
| `meta.title` | text | – |  |  | Page name in the browser tab and search results, e.g. "About". The site adds the separator and the store name. Empty: the home page title. | Título SEO |
| `meta.description` | text | – |  |  | Search-result and link-preview text. Empty: the site default. Placeholders: {store}, the store name, and {city}, the store city. | Descripción SEO |
| `….label` | text | ✓ |  |  | Text of the link or button. | Texto |
| `….href` | text | ✓ |  |  | Where it goes: a path on the site (/nosotros/) or a full URL. | Enlace |
| `….src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `….alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |

<!-- /content-model:shared -->

**More on these fields:**

- `template`: the same as the file name (`home.yaml` has `template: "home"`).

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

<!-- content-model:page-home -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `sections` | list of section | ✓ |  |  | The sections of the page, in page order. | Secciones |
| `sections[].type` | choice | ✓ |  |  | Kind of section. Set when the section is added; do not change it. | Tipo de sección |
| `sections[].hidden` | yes/no | – | no |  | Hide the section without deleting its copy. The footer and help links go to the anchor "preguntas": hiding the section that has it leaves them pointing at nothing. | Oculta |
| `sections[].anchor` | text | – |  |  | Name of the section in a link (/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. The footer and help links go to "preguntas", so keep it on the questions section. | Ancla |
| `hero` | group | – |  |  | Top banner of the home page. | Portada |
| `hero.variant` | choice: lifestyle, producto | – | `lifestyle` |  | Hero variant: lifestyle (full-width photo behind the copy) or producto (packshots beside the copy, with a product card). Each variant shows only the fields it needs. | Variante de portada |
| `hero.eyebrow` | text | ✓ |  |  | Small line above the headline. | Antetítulo |
| `hero.headline` | text | ✓ |  |  | Main heading. Words between *asterisks* are emphasized. | Título |
| `hero.lead` | text | ✓ |  |  | Paragraph under the headline. | Texto |
| `hero.primaryButton` | link | ✓ |  |  | Main button. | Botón principal |
| `hero.whatsappButtonLabel` | text | ✓ |  |  | Text of the button that opens WhatsApp. The number comes from the settings. | Botón de WhatsApp |
| `hero.whatsappButtonShortLabel` | text | – |  |  | Short text of the WhatsApp button on a phone, e.g. "Consultar". Empty: the phone shows the full text. The full text stays the name of the button for screen readers. | Botón de WhatsApp en el teléfono |
| `hero.chips` | list of text (1 to 3) | ✓ |  |  | One to three small badges under the buttons, e.g. the free-shipping note. The first gets a truck, the others a check. They show on tablets and computers, not on a phone. | Etiquetas (each one: Etiqueta) |
| `hero.chips[]` | text | – |  |  | One small badge under the buttons. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Etiqueta |
| `hero.featuredProduct` | product | – |  |  | The product whose card sits on the picture. Empty: no card. | Producto de la tarjeta |
| `hero.packshots` | list of product (1 to 2) | – |  |  | Packshots of the producto variant: one or two products, in order. Required by that variant; the lifestyle variant does not show them. | Productos de portada (each one: Producto) |
| `hero.packshots[]` | product | – |  |  | One packshot. The first is the large one; the second overlaps it. | Producto |
| `hero.image` | group | – |  |  | Large picture beside the headline (lifestyle variant). | Imagen de portada |
| `hero.image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `hero.image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `categories` | group | – |  |  | Category tiles. | Categorías |
| `categories.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `categories.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `categories.link` | link | ✓ |  |  | Link beside the title. | Enlace de la sección |
| `categories.handles` | list of category (2 to 12) | ✓ |  |  | Two to twelve category tiles, in order. Two or three fill one row on a computer; with more, four to a row. On the phone, two to a row, and an odd last one takes the full row. | Categorías mostradas (each one: Categoría) |
| `categories.handles[]` | category | – |  |  | One category tile. They show in this order. | Categoría |
| `featured` | group | – |  |  | Featured products: one to eight, in the order of the list. | Destacados |
| `featured.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `featured.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `featured.link` | link | ✓ |  |  | Link beside the title. | Enlace de la sección |
| `featured.products` | list of product (1 to 8) | ✓ |  |  | One to eight products, in order: four to a row, two on the phone. Each product once. | Productos mostrados (each one: Producto) |
| `featured.products[]` | product | – |  |  | One product card. They show in this order. | Producto |
| `howToOrder` | group | – |  |  | How to order, in three to five steps. | Cómo pedir |
| `howToOrder.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `howToOrder.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `howToOrder.steps` | list of group (3 to 5) | ✓ |  |  | Three to five steps, in order, side by side on wide screens. | Pasos (each one: Paso) |
| `howToOrder.steps[].number` | text | – |  |  | Number on the step, e.g. "01". Empty: the step has no number. | Número |
| `howToOrder.steps[].title` | text | ✓ |  |  | Heading of the step. | Título del paso |
| `howToOrder.steps[].text` | text | ✓ |  |  | Paragraph of the step. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Texto del paso |
| `howToOrder.button` | group | ✓ |  |  | Button that starts an order. | Botón de inicio de pedido |
| `howToOrder.button.label` | text | ✓ |  |  | Text of the button; it goes to the shop. | Texto del botón |
| `goals` | group | – |  |  | Goals: routes to choose from. | Tu objetivo |
| `goals.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `goals.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `goals.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `goals.items` | list of group (1 to 4) | ✓ |  |  | One to four goal cards, in order. | Objetivos (each one: Objetivo) |
| `goals.items[].number` | text | – |  |  | Number on the card, e.g. "01". Empty: the card has no number. | Número |
| `goals.items[].title` | text | ✓ |  |  | Heading of the goal. | Título del objetivo |
| `goals.items[].text` | text | ✓ |  |  | Paragraph of the goal. | Texto del objetivo |
| `goals.items[].image` | group | – |  |  | Picture of the goal. | Imagen del objetivo |
| `goals.items[].image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `goals.items[].image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `goals.items[].link` | link | ✓ |  |  | Link to a category or to the shop. | Enlace del objetivo |
| `combos` | group | – |  |  | Combos: the products flagged as combos. The section shows at most 3, in catalog order; the rest are only in the shop. | Combos |
| `combos.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `combos.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `combos.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `combos.link` | link | ✓ |  |  | Link beside the title, to all the combos. | Enlace de la sección |
| `faq` | group | – |  |  | Frequently asked questions. | Preguntas frecuentes |
| `faq.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `faq.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `faq.lead` | text | ✓ |  |  | Paragraph under the title. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Texto |
| `faq.askLabel` | text | ✓ |  |  | Button under the questions; it opens WhatsApp. | Botón de WhatsApp |
| `faq.askMessage` | text | ✓ |  |  | Text of the message that opens in WhatsApp with the question button. Placeholder: {store}. | Mensaje de la pregunta |
| `faq.items` | list of group (1 to 12) | ✓ |  |  | One to twelve questions, in order. The first one is open. | Preguntas (each one: Pregunta y respuesta) |
| `faq.items[].anchor` | text | – |  |  | Name of the question in a link (/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. It can stay empty: the question shows without a link. A footer or menu link to this question uses that name (/#name); when the question is not shown, the link goes to the questions. | Ancla |
| `faq.items[].question` | text | ✓ |  |  | Question. | Pregunta |
| `faq.items[].answer` | text | ✓ |  |  | The answer, which opens when the question is tapped. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Respuesta |
| `offers` | group | – |  |  | Offers by WhatsApp: a button that opens the chat with the message ready. | Ofertas por WhatsApp |
| `offers.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `offers.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `offers.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `offers.buttonLabel` | text | ✓ |  |  | Button that opens WhatsApp with the offers message already written. The message is in the WhatsApp settings. | Texto del botón |
| `offers.helper` | text | ✓ |  |  | Small note under the button. | Nota |
| `social` | group | – |  |  | Social networks: Instagram and TikTok. Each one comes from its account in the store settings; with no account, the section is not shown. | Redes |
| `social.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `social.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `social.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `social.instagram` | group | ✓ |  |  | Instagram card. | Instagram |
| `social.instagram.name` | text | ✓ |  |  | Name of the network on the card, e.g. "Instagram". | Nombre de la red |
| `social.instagram.followLabel` | text | ✓ |  |  | Text of the follow button. | Botón seguir |
| `social.instagram.profileLabel` | text | ✓ |  |  | Text of the button that opens the profile. | Botón del perfil |
| `social.instagram.posts` | list of group (3 to 9) | ✓ |  |  | Three to nine latest posts, in order, three to a row. | Publicaciones (each one: Publicación) |
| `social.instagram.posts[].image` | group | – |  |  | Picture of the post. | Imagen de la publicación |
| `social.instagram.posts[].image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.instagram.posts[].image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.instagram.posts[].video` | yes/no | – | no |  | Whether the post is a video; it gets a play mark. | Es video |
| `social.tiktok` | group | ✓ |  |  | TikTok card. | TikTok |
| `social.tiktok.name` | text | ✓ |  |  | Name of the network on the card, e.g. "TikTok". | Nombre de la red |
| `social.tiktok.followLabel` | text | ✓ |  |  | Text of the follow button. | Botón seguir |
| `social.tiktok.fallbackLabel` | text | ✓ |  |  | Link to the TikTok profile, shown when the embed is blocked. | Enlace de respaldo |
| `social.tiktok.snapshots` | group | – |  |  | Screenshots of the TikTok widget, shown in the card until the live embed has loaded so the swap is hardly noticed. A width with no screenshot shows the video covers instead. The numbers in a screenshot go stale: the live embed shows the real ones. | Capturas del widget |
| `social.tiktok.snapshots.mobile` | group | – |  |  | Picture of the narrow TikTok card, as on a phone, shown while the live content loads. Use a screenshot of the narrow layout of the TikTok widget. With no picture, the video covers show instead. | Captura estrecha |
| `social.tiktok.snapshots.mobile.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.snapshots.mobile.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.snapshots.desktop` | group | – |  |  | Picture of the wide TikTok card, as on a computer, shown while the live content loads. Use a screenshot of the wide layout of the TikTok widget. With no picture, the video covers show instead. | Captura ancha |
| `social.tiktok.snapshots.desktop.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.snapshots.desktop.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.covers` | list of group (≤ 6) | – | `[]` |  | Up to six video covers, shown in the card until the TikTok embed has loaded, for any width that has no screenshot; empty tiles take the place of any missing. | Portadas de videos (each one: Portada) |
| `social.tiktok.covers[].src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.covers[].alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |

<!-- /content-model:page-home -->

**More on these fields:**

- `sections[].hidden`: the payment and shipping links of the footer go to their questions (`faq-pagos`, `faq-envios`) when the home page shows them; hiding the section that has them leaves them pointing at nothing.
- `faq.items[].anchor`: the footer opens the payment question as `faq-pagos` and the shipping cost question as `faq-envios`.
- `offers.buttonLabel`: the message is `offersTemplate` in the WhatsApp settings.
- `social.tiktok.snapshots.mobile`: shown below 600 px and from 768 to 1199 px. The shipped file is `src/assets/site/tiktok/widget-mobile.png`; replacing it under the same name needs no edit here.
- `social.tiktok.snapshots.desktop`: shown from 600 to 767 px and from 1200 px. The shipped file is `src/assets/site/tiktok/widget-desktop.png`; replacing it under the same name needs no edit here.
- `social.tiktok.covers[].alt`: the text is the placeholder's; the placeholder shows the covers as decoration.

### `collection.yaml` (`template: "collection"`) (every category page)

<!-- content-model:page-collection -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `homeLabel` | text | ✓ |  |  | First item of the breadcrumb: the home page, e.g. "Inicio". | Inicio (migas) |
| `shopLabel` | text | ✓ |  |  | Name of the store: the title of the Tienda page and its breadcrumb item, e.g. "Tienda". | Tienda |
| `breadcrumbLabel` | text | – | `Ruta de navegación` | yes | Accessible name of the breadcrumb, e.g. "Ruta de navegación". | Accesible: ruta |
| `categoriesLabel` | text | – | `Categorías` | yes | Accessible name of the row of category chips, e.g. "Categorías". | Accesible: categorías |
| `allLabel` | text | ✓ |  |  | Chip that shows every product, e.g. "Todos". | Filtro "todos" |
| `combosLabel` | text | ✓ |  |  | Chip and title of the combos list, e.g. "Combos". Shown only when the catalog has a combo. | Combos |
| `freeShippingBadge` | text | ✓ |  |  | Badge in the page header, hidden on phones (the top bar already says it). {threshold} becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}". The {threshold} amount is edited in "Free shipping threshold", in the store settings. | Envío gratis |
| `sortLabel` | text | ✓ |  |  | Label of the sort menu, e.g. "Ordenar". | Etiqueta de orden |
| `sortOptions` | group | ✓ |  |  | Texts of the three options of the sort menu. | Opciones de orden |
| `sortOptions.popular` | text | ✓ |  |  | First option: the order of the list, e.g. "Más pedidos". | Más pedidos |
| `sortOptions.priceAsc` | text | ✓ |  |  | Second option, the lowest price first, e.g. "Precio: menor a mayor". | Precio: de menor a mayor |
| `sortOptions.priceDesc` | text | ✓ |  |  | Third option, the highest price first, e.g. "Precio: mayor a menor". | Precio: de mayor a menor |
| `resultCount` | group | ✓ |  |  | Count above the grid, with its singular and plural forms. | Contador |
| `resultCount.one` | text | ✓ |  |  | Count above the grid for exactly one product. {shown} and {total} are filled in, e.g. "{shown} de {total} producto". | Uno |
| `resultCount.many` | text | ✓ |  |  | Count above the grid for any other number. {shown} and {total} are filled in, e.g. "{shown} de {total} productos". | Varios |
| `loadMoreLabel` | text | ✓ |  |  | Button under the grid that shows the next page of products, e.g. "Ver más productos". | Ver más |
| `emptyCollection` | text | ✓ |  |  | Shown when the list has no products. | Categoría vacía |

<!-- /content-model:page-collection -->

**More on these fields:**

- `sortOptions`: the options and their order are fixed in the code (`SORT_MODES`).
- `resultCount`: `{shown}` and `{total}` are filled in.

### `product.yaml` (`template: "product"`) (every product page)

<!-- content-model:page-product -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `breadcrumbLabel` | text | – | `Ruta de navegación` | yes | Accessible name of the breadcrumb, e.g. "Ruta de navegación". | Nombre de la ruta |
| `breadcrumbHome` | text | ✓ |  |  | First item of the breadcrumb, e.g. "Inicio". | Migas: inicio |
| `breadcrumbShop` | text | ✓ |  |  | Second item of the breadcrumb, a link to the store, e.g. "Tienda". | Migas: tienda |
| `flavorLegend` | text | ✓ |  |  | Label above the flavor chips, e.g. "Sabor". Used when the product's variants are flavors. | Título de sabores |
| `optionLegend` | text | ✓ |  |  | Label above the option chips (presentations and other choices), e.g. "Presentación". | Título de presentaciones |
| `unavailableLabel` | text | – | `Agotado` | yes | Read by screen readers after the name of an option that is sold out, e.g. "Agotado". | Texto de agotado |
| `servingsTemplate` | text | ✓ |  |  | Servings in the line under the title. {servings} becomes the number, e.g. "{servings} porciones". | Porciones |
| `includesTitle` | text | ✓ |  |  | Heading of a combo's list of items, e.g. "Incluye". | Título de incluye |
| `benefitsTitle` | text | – | `Beneficios` | yes | Heading of the benefits list, read by screen readers only, e.g. "Beneficios". | Título de beneficios |
| `quantityLabel` | text | – | `Cantidad` | yes | Accessible name of the quantity control, e.g. "Cantidad". | Nombre de la cantidad |
| `quantityDecrease` | text | – | `Restar uno` | yes | Accessible name of the minus button of the quantity control, e.g. "Restar uno". | Accesible: restar |
| `quantityIncrease` | text | – | `Sumar uno` | yes | Accessible name of the plus button of the quantity control, e.g. "Sumar uno". | Accesible: sumar |
| `addToCart` | text | ✓ |  |  | Button that adds the chosen option and quantity to the cart, e.g. "Agregar al carrito". | Botón agregar al carrito |
| `orderWhatsapp` | text | ✓ |  |  | Green button that orders this product alone in a WhatsApp chat; with other products or another flavor in the cart it asks first (unless this one is sold out and not in the cart). E.g. "Pedir solo este producto". | Botón pedir solo este producto |
| `orderNow` | text | – | `Pedir solo esto` |  | The green button while the compact bar is stuck to the bottom of a phone screen; keep it very short, e.g. "Pedir solo esto". | Botón corto de WhatsApp (teléfono) |
| `addCountToCart` | text | – | `Agregar {count} al carrito` |  | The add button while the bar is stuck and the quantity is 2 or more. {count} becomes the quantity, e.g. "Agregar {count} al carrito". | Botón agregar varios (teléfono) |
| `askTitle` | group | – |  |  | Title of the panel shown when the green button is pressed with other products or another flavor in the cart. | Pregunta: título |
| `askTitle.one` | text | ✓ |  |  | For one product in the cart. {count} is filled in, e.g. "Ya tienes {count} producto en tu carrito". | Uno |
| `askTitle.many` | text | ✓ |  |  | For any other number. {count} is filled in, e.g. "Ya tienes {count} productos en tu carrito". | Varios |
| `askQuestion` | text | – | `¿Cómo quieres pedir {product}?` |  | Line under the panel's title. {product} becomes the product name, e.g. "¿Cómo quieres pedir {product}?". | Pregunta: texto |
| `askAdd` | text | – | `Agregarlo a mi carrito` |  | Choice that adds the product and opens the cart, e.g. "Agregarlo a mi carrito". | Pregunta: agregar |
| `askViewCart` | text | – | `Ver mi carrito` |  | Replaces the add choice when this product and flavor are already in the cart, e.g. "Ver mi carrito". | Pregunta: ver carrito |
| `askCancel` | text | – | `Cancelar` |  | Closes the panel and does nothing, e.g. "Cancelar". | Pregunta: cancelar |
| `mobileBar` | choice: labeled, compact | – | `compact` | yes | Style of the fixed buy bar at the bottom of the phone screen: labeled (two rows with written buttons) or compact (the default; one short row: "Agregar al carrito" and a short WhatsApp button). Desktop is not affected. | Barra de compra en el móvil |
| `freeShippingBadge` | text | ✓ |  |  | Badge on the photo. {threshold} becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}". The {threshold} amount is edited in "Free shipping threshold", in the store settings. | Insignia de envío gratis |
| `imageZoom` | yes/no | – | yes | yes | Show the zoom button on the product photo. Off: no button and no zoom script; the photo stays as it is. Products without a photo never get it. | Zoom de la foto |
| `zoomInLabel` | text | – | `Ampliar foto` | yes | Accessible name of the zoom button while the photo is small, e.g. "Ampliar foto". | Nombre: ampliar |
| `zoomOutLabel` | text | – | `Reducir foto` | yes | Accessible name of the zoom button while the photo is enlarged, e.g. "Reducir foto". | Nombre: reducir |
| `photoButtonLabel` | text | – | `Ver foto {n} de {total}` | yes | Accessible name of each small photo under the main photo, when the product has two or more. {n} is the photo's number and {total} how many there are, e.g. "Ver foto {n} de {total}". | Nombre: foto pequeña |
| `assurance` | list of group (≤ 4) | ✓ |  |  | Assurance row under the product info, in order: up to 4 items. An empty list hides the row. | Garantías (each one: Garantía) |
| `assurance[].icon` | choice: truck, clock, shield, check, phone | ✓ |  |  | Icon before the text: truck, clock, shield, check or phone. | Ícono |
| `assurance[].text` | text | ✓ |  |  | A short promise in the row under the product information, e.g. "Quito: mismo día". You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Texto |
| `relatedEyebrow` | text | ✓ |  |  | Small label above the related products, e.g. "También te puede gustar". | Etiqueta de relacionados |
| `relatedTitle` | text | ✓ |  |  | Heading of the related products. One word between asterisks is emphasized, e.g. "Productos *relacionados*". | Título de relacionados |
| `relatedLinkLabel` | text | ✓ |  |  | Link to the product's category after the related products heading, e.g. "Ver más". | Enlace de relacionados |
| `relatedCount` | integer 1 to 8 | ✓ |  |  | How many related products to show: a whole number from 1 to 8. | Cantidad de relacionados |

<!-- /content-model:page-product -->

**More on these fields:**

- `mobileBar`: `compact` grows into the labeled bar where the page reaches its place.
- `askTitle`: `{count}` is filled in.

### `about.yaml` (`template: "about"`) (Nosotros)

A list of sections in `sections`, shown in list order, as on the home page: move, hide, add or remove items the same way. It takes the types `story`, `values`, `brands` and `closing`, and every type of `home.yaml` except `hero`, with the same fields (the table below lists them). A section borrowed from the home page holds its own words: editing the questions here does not change the home page's.

The `story` holds the page's main title, so the list has it exactly once, and it is always shown; it can move. A list without it or with two is refused, with a message in Spanish and English. It has no `hidden` field, so the CMS offers no switch for it. A file that still carries `hidden` on the `story` builds without an error: the key is ignored and the story shows. Each anchor is used once on the page. Sections with nothing to show are left out, as on the home page. Menu and footer links to `/#name` mean the home page's sections only, never these. Catalog links in any section, borrowed ones too, are checked at publish as the rest of the page copy.

<!-- content-model:page-about -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `sections` | list of section | ✓ |  |  | The sections of the page, in page order. Each holds its own words: editing the questions, the steps or another section here does not change the home page. | Secciones |
| `sections[].type` | choice | ✓ |  |  | Kind of section. Set when the section is added; do not change it. | Tipo de sección |
| `sections[].hidden` | yes/no | – | no |  | Hide the section without deleting its copy. | Oculta |
| `sections[].anchor` | text | – |  |  | Name of the section in a link to this page (/nosotros/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. Links to /#name go to the sections of the home page, not to these. | Ancla |
| `story` | group | – |  |  | The story of the shop, with the main title of the page. It goes once. It can move in the list, but it is always shown. | Historia |
| `story.eyebrow` | text | ✓ |  |  | Small line above the heading. | Antetítulo |
| `story.headline` | text | ✓ |  |  | Main heading. A phrase in single asterisks is shown in the accent color. | Título |
| `story.paragraphs` | list of text (1 to 3) | ✓ |  |  | One to three paragraphs under the heading. The first is the larger lead. | Párrafos (each one: Párrafo) |
| `story.buttons` | list of link (1 to 2) | ✓ |  |  | One or two buttons: the first is the main one. | Botones (each one: Botón) |
| `story.buttons[]` | link | – |  |  | A link or button. | Botón |
| `story.image` | group | – |  |  | Photo beside the text. Leave the whole field out to hide the photo slot. | Foto (opcional) |
| `story.image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `story.image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `values` | group | – |  |  | What the shop cares about, in cards. | Valores |
| `values.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `values.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `values.items` | list of group (2 to 6) | ✓ |  |  | Two to six values, one card each. | Valores (each one: Valor) |
| `values.items[].icon` | choice: shield, heart, truck, leaf | ✓ |  |  | The drawing on the card. | Ícono |
| `values.items[].title` | text | ✓ |  |  | Name of the value. | Nombre |
| `values.items[].text` | text | ✓ |  |  | One or two sentences about the value. | Texto |
| `brands` | group | – |  |  | The brands of the catalog. With no brand, the section is not shown. | Marcas |
| `brands.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `brands.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `brands.moreLabel` | text | ✓ |  |  | On a phone the first brands show; this button shows the rest. E.g. "Ver todas las marcas". | Botón: ver todas las marcas |
| `closing` | group | – |  |  | A band with a question and two buttons. | Banda final |
| `closing.title` | text | ✓ |  |  | Large text of the closing band, before the footer. E.g. "Ready to order?". | Pregunta |
| `closing.shop` | link | ✓ |  |  | Button of the closing band that goes to the shop. E.g. "Ver productos". | Botón: tienda |
| `closing.whatsappLabel` | text | ✓ |  |  | Text of the closing band button that opens WhatsApp with the store greeting. E.g. "Escríbenos por WhatsApp". | Botón de WhatsApp |
| `categories` | group | – |  |  | Category tiles. It holds its own words: changing them here does not change the home page. | Categorías |
| `categories.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `categories.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `categories.link` | link | ✓ |  |  | Link beside the title. | Enlace de la sección |
| `categories.handles` | list of category (2 to 12) | ✓ |  |  | Two to twelve category tiles, in order. Two or three fill one row on a computer; with more, four to a row. On the phone, two to a row, and an odd last one takes the full row. | Categorías mostradas (each one: Categoría) |
| `categories.handles[]` | category | – |  |  | One category tile. They show in this order. | Categoría |
| `featured` | group | – |  |  | Featured products: one to eight, in the order of the list. It holds its own words: changing them here does not change the home page. | Destacados |
| `featured.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `featured.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `featured.link` | link | ✓ |  |  | Link beside the title. | Enlace de la sección |
| `featured.products` | list of product (1 to 8) | ✓ |  |  | One to eight products, in order: four to a row, two on the phone. Each product once. | Productos mostrados (each one: Producto) |
| `featured.products[]` | product | – |  |  | One product card. They show in this order. | Producto |
| `howToOrder` | group | – |  |  | How to order, in three to five steps. It holds its own words: changing them here does not change the home page. | Cómo pedir |
| `howToOrder.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `howToOrder.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `howToOrder.steps` | list of group (3 to 5) | ✓ |  |  | Three to five steps, in order, side by side on wide screens. | Pasos (each one: Paso) |
| `howToOrder.steps[].number` | text | – |  |  | Number on the step, e.g. "01". Empty: the step has no number. | Número |
| `howToOrder.steps[].title` | text | ✓ |  |  | Heading of the step. | Título del paso |
| `howToOrder.steps[].text` | text | ✓ |  |  | Paragraph of the step. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Texto del paso |
| `howToOrder.button` | group | ✓ |  |  | Button that starts an order. | Botón de inicio de pedido |
| `howToOrder.button.label` | text | ✓ |  |  | Text of the button; it goes to the shop. | Texto del botón |
| `goals` | group | – |  |  | Goals: routes to choose from. It holds its own words: changing them here does not change the home page. | Tu objetivo |
| `goals.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `goals.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `goals.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `goals.items` | list of group (1 to 4) | ✓ |  |  | One to four goal cards, in order. | Objetivos (each one: Objetivo) |
| `goals.items[].number` | text | – |  |  | Number on the card, e.g. "01". Empty: the card has no number. | Número |
| `goals.items[].title` | text | ✓ |  |  | Heading of the goal. | Título del objetivo |
| `goals.items[].text` | text | ✓ |  |  | Paragraph of the goal. | Texto del objetivo |
| `goals.items[].image` | group | – |  |  | Picture of the goal. | Imagen del objetivo |
| `goals.items[].image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `goals.items[].image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `goals.items[].link` | link | ✓ |  |  | Link to a category or to the shop. | Enlace del objetivo |
| `combos` | group | – |  |  | Combos: the products flagged as combos. The section shows at most 3, in catalog order; the rest are only in the shop. It holds its own words: changing them here does not change the home page. | Combos |
| `combos.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `combos.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `combos.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `combos.link` | link | ✓ |  |  | Link beside the title, to all the combos. | Enlace de la sección |
| `faq` | group | – |  |  | Frequently asked questions. It holds its own words: changing them here does not change the home page. | Preguntas frecuentes |
| `faq.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `faq.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `faq.lead` | text | ✓ |  |  | Paragraph under the title. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Texto |
| `faq.askLabel` | text | ✓ |  |  | Button under the questions; it opens WhatsApp. | Botón de WhatsApp |
| `faq.askMessage` | text | ✓ |  |  | Text of the message that opens in WhatsApp with the question button. Placeholder: {store}. | Mensaje de la pregunta |
| `faq.items` | list of group (1 to 12) | ✓ |  |  | One to twelve questions, in order. The first one is open. | Preguntas (each one: Pregunta y respuesta) |
| `faq.items[].anchor` | text | – |  |  | Name of the question in a link to this page (/nosotros/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. It can stay empty. | Ancla |
| `faq.items[].question` | text | ✓ |  |  | Question. | Pregunta |
| `faq.items[].answer` | text | ✓ |  |  | The answer, which opens when the question is tapped. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Respuesta |
| `offers` | group | – |  |  | Offers by WhatsApp: a button that opens the chat with the message ready. It holds its own words: changing them here does not change the home page. | Ofertas por WhatsApp |
| `offers.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `offers.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `offers.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `offers.buttonLabel` | text | ✓ |  |  | Button that opens WhatsApp with the offers message already written. The message is in the WhatsApp settings. | Texto del botón |
| `offers.helper` | text | ✓ |  |  | Small note under the button. | Nota |
| `social` | group | – |  |  | Social networks: Instagram and TikTok. Each one comes from its account in the store settings; with no account, the section is not shown. It holds its own words: changing them here does not change the home page. | Redes |
| `social.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `social.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `social.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `social.instagram` | group | ✓ |  |  | Instagram card. | Instagram |
| `social.instagram.name` | text | ✓ |  |  | Name of the network on the card, e.g. "Instagram". | Nombre de la red |
| `social.instagram.followLabel` | text | ✓ |  |  | Text of the follow button. | Botón seguir |
| `social.instagram.profileLabel` | text | ✓ |  |  | Text of the button that opens the profile. | Botón del perfil |
| `social.instagram.posts` | list of group (3 to 9) | ✓ |  |  | Three to nine latest posts, in order, three to a row. | Publicaciones (each one: Publicación) |
| `social.instagram.posts[].image` | group | – |  |  | Picture of the post. | Imagen de la publicación |
| `social.instagram.posts[].image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.instagram.posts[].image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.instagram.posts[].video` | yes/no | – | no |  | Whether the post is a video; it gets a play mark. | Es video |
| `social.tiktok` | group | ✓ |  |  | TikTok card. | TikTok |
| `social.tiktok.name` | text | ✓ |  |  | Name of the network on the card, e.g. "TikTok". | Nombre de la red |
| `social.tiktok.followLabel` | text | ✓ |  |  | Text of the follow button. | Botón seguir |
| `social.tiktok.fallbackLabel` | text | ✓ |  |  | Link to the TikTok profile, shown when the embed is blocked. | Enlace de respaldo |
| `social.tiktok.snapshots` | group | – |  |  | Screenshots of the TikTok widget, shown in the card until the live embed has loaded so the swap is hardly noticed. A width with no screenshot shows the video covers instead. The numbers in a screenshot go stale: the live embed shows the real ones. | Capturas del widget |
| `social.tiktok.snapshots.mobile` | group | – |  |  | Picture of the narrow TikTok card, as on a phone, shown while the live content loads. Use a screenshot of the narrow layout of the TikTok widget. With no picture, the video covers show instead. | Captura estrecha |
| `social.tiktok.snapshots.mobile.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.snapshots.mobile.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.snapshots.desktop` | group | – |  |  | Picture of the wide TikTok card, as on a computer, shown while the live content loads. Use a screenshot of the wide layout of the TikTok widget. With no picture, the video covers show instead. | Captura ancha |
| `social.tiktok.snapshots.desktop.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.snapshots.desktop.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.covers` | list of group (≤ 6) | – | `[]` |  | Up to six video covers, shown in the card until the TikTok embed has loaded, for any width that has no screenshot; empty tiles take the place of any missing. | Portadas de videos (each one: Portada) |
| `social.tiktok.covers[].src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.covers[].alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |

<!-- /content-model:page-about -->

**More on these fields:**

- `sections[].hidden`: the `story` has no such field. A file with `hidden` on the story still builds: the key is ignored and the story shows.
- `sections[].anchor`: each anchor is used once on the page, questions included.
- `brands`: the brands are chips, and each one links to the search results of its brand.
- `brands.moreLabel`: on a phone the first ten brands show.

### `contacts.yaml` (`template: "contacts"`) (Contacto)

A list of sections in `sections`, shown in list order, as on Nosotros: move, hide, add or remove items the same way. It takes the types `heading`, `contact` and `map`, and every type of `home.yaml` except `hero`, with the same fields (the table below lists them). A section borrowed from the home page holds its own words: editing its questions here does not change the home page's.

The `heading` holds the page's main title, so the list has it exactly once, and it is always shown; it can move. A list without it or with two is refused, with a message in Spanish and English. It has no `hidden` field, so the CMS offers no switch for it. The `contact` section (the cards and the form) goes once, hidden or not: a second one is refused, so the page never draws two forms. The `map` is optional and goes once, hidden or not, and a second one is refused the same way: with no map in the list, with the map hidden, or with no location or map link in the store settings, the page draws no map. Its anchor is always `mapa`, so no other section of the page may take that anchor. The footer's address and the address card's link go to the map while the page draws it; otherwise to the store's directions in Google Maps, and otherwise to the contact page. Each anchor is used once on the page. Sections with nothing to show are left out, as on the home page. Catalog links in any section, borrowed ones too, are checked at publish as the rest of the page copy.

<!-- content-model:page-contacts -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `sections` | list of section | ✓ |  |  | The sections of the page, in page order. Each holds its own words: editing the questions or another section here does not change the home page. | Secciones |
| `sections[].type` | choice | ✓ |  |  | Kind of section. Set when the section is added; do not change it. | Tipo de sección |
| `sections[].hidden` | yes/no | – | no |  | Hide the section without deleting its copy. | Oculta |
| `sections[].anchor` | text | – |  |  | Name of the section in a link to this page (/contacto/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. Links to /#name go to the sections of the home page, not to these. | Ancla |
| `heading` | group | – |  |  | The main title of the page, with its label and paragraph. It goes once. It can move in the list, but it is always shown. | Encabezado |
| `heading.eyebrow` | text | ✓ |  |  | Small label above the heading. | Etiqueta superior |
| `heading.headline` | text | ✓ |  |  | Main heading. A phrase in single asterisks is shown in the accent color. | Título |
| `heading.lead` | text | ✓ |  |  | Paragraph under the heading. | Texto |
| `contact` | group | – |  |  | Contact cards and the form, in one section. It goes once, hidden or not: the page has one form. | Contacto |
| `contact.cards` | group | ✓ |  |  | Labels and helper texts of the six contact cards. | Tarjetas de contacto |
| `contact.cards.whatsapp` | group | ✓ |  |  | WhatsApp card, highlighted. The number and link come from the settings. | WhatsApp |
| `contact.cards.whatsapp.label` | text | ✓ |  |  | Card label, shown in small capitals. | WhatsApp: etiqueta |
| `contact.cards.whatsapp.helper` | text | ✓ |  |  | Small line under the value. | WhatsApp: texto |
| `contact.cards.whatsapp.prefill` | text | ✓ |  |  | Text the WhatsApp link opens with. Placeholder: {store}, the store name. | WhatsApp: mensaje inicial |
| `contact.cards.phone` | group | ✓ |  |  | Phone card. The number and the tel: link come from the settings. | Teléfono |
| `contact.cards.phone.label` | text | ✓ |  |  | Card label, shown in small capitals. | Teléfono: etiqueta |
| `contact.cards.phone.helper` | text | ✓ |  |  | Small line under the value. | Teléfono: texto |
| `contact.cards.address` | group | ✓ |  |  | Address card. The address and city come from the settings. Without an address in the settings, the card is not shown. Its link goes to the map of this page when it is shown; otherwise to the directions in Google Maps. | Dirección |
| `contact.cards.address.label` | text | ✓ |  |  | Card label, shown in small capitals. | Dirección: etiqueta |
| `contact.cards.hours` | group | ✓ |  |  | Opening hours card. The hours come from the settings. Without hours, the card is not shown. | Horario |
| `contact.cards.hours.label` | text | ✓ |  |  | Card label, shown in small capitals. | Horario: etiqueta |
| `contact.cards.hours.helper` | text | ✓ |  |  | Small line under the value. | Horario: texto |
| `contact.cards.tiktok` | group | ✓ |  |  | TikTok card. The handle and link come from the settings. Without a TikTok account, the card is not shown. | TikTok |
| `contact.cards.tiktok.label` | text | ✓ |  |  | Card label, shown in small capitals. | TikTok: etiqueta |
| `contact.cards.tiktok.helper` | text | ✓ |  |  | Small line under the value. | TikTok: texto |
| `contact.cards.instagram` | group | ✓ |  |  | Instagram card. The handle and link come from the settings. Without an Instagram account, the card is not shown. | Instagram |
| `contact.cards.instagram.label` | text | ✓ |  |  | Card label, shown in small capitals. | Instagram: etiqueta |
| `contact.cards.instagram.helper` | text | ✓ |  |  | Small line under the value. | Instagram: texto |
| `contact.form` | group | ✓ |  |  | Contact form. | Formulario de contacto |
| `contact.form.title` | text | ✓ |  |  | Heading above the form. | Formulario: título |
| `contact.form.nameLabel` | text | ✓ |  |  | Name field label. The name is optional: say so in the text, for example "Nombre (opcional)". | Formulario: nombre |
| `contact.form.namePlaceholder` | text | ✓ |  |  | Name field example text. | Formulario: ejemplo de nombre |
| `contact.form.messageLabel` | text | ✓ |  |  | Message field label. | Formulario: mensaje |
| `contact.form.messagePlaceholder` | text | ✓ |  |  | Message field example text. | Formulario: ejemplo de mensaje |
| `contact.form.submitLabel` | text | ✓ |  |  | Button that opens WhatsApp with the message. | Formulario: botón |
| `contact.form.note` | text | ✓ |  |  | Note under the button. | Formulario: nota |
| `contact.form.errors` | group | ✓ |  |  | Message for the required field left empty: the message. | Formulario: errores |
| `contact.form.errors.message` | text | ✓ |  |  | Shown when the message is empty. | Error de mensaje |
| `map` | group | – |  |  | The store map, with its placeholder text and directions button. With no location in the settings and no fallback link it is not shown. It goes once, hidden or not; its anchor is always "mapa". | Mapa |
| `map.title` | text | ✓ |  |  | Title of the map frame, read by screen readers. | Mapa: título |
| `map.fallback` | text | ✓ |  |  | Text on the placeholder behind the map, shown while it loads or if it is blocked. Placeholder: {city}, the store city. | Mapa: texto de espera |
| `map.directions` | text | ✓ |  |  | Label of the button under the map that opens the address in Google Maps in a new tab. | Mapa: botón de cómo llegar |
| `categories` | group | – |  |  | Category tiles. It holds its own words: changing them here does not change the home page. | Categorías |
| `categories.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `categories.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `categories.link` | link | ✓ |  |  | Link beside the title. | Enlace de la sección |
| `categories.handles` | list of category (2 to 12) | ✓ |  |  | Two to twelve category tiles, in order. Two or three fill one row on a computer; with more, four to a row. On the phone, two to a row, and an odd last one takes the full row. | Categorías mostradas (each one: Categoría) |
| `categories.handles[]` | category | – |  |  | One category tile. They show in this order. | Categoría |
| `featured` | group | – |  |  | Featured products: one to eight, in the order of the list. It holds its own words: changing them here does not change the home page. | Destacados |
| `featured.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `featured.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `featured.link` | link | ✓ |  |  | Link beside the title. | Enlace de la sección |
| `featured.products` | list of product (1 to 8) | ✓ |  |  | One to eight products, in order: four to a row, two on the phone. Each product once. | Productos mostrados (each one: Producto) |
| `featured.products[]` | product | – |  |  | One product card. They show in this order. | Producto |
| `howToOrder` | group | – |  |  | How to order, in three to five steps. It holds its own words: changing them here does not change the home page. | Cómo pedir |
| `howToOrder.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `howToOrder.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `howToOrder.steps` | list of group (3 to 5) | ✓ |  |  | Three to five steps, in order, side by side on wide screens. | Pasos (each one: Paso) |
| `howToOrder.steps[].number` | text | – |  |  | Number on the step, e.g. "01". Empty: the step has no number. | Número |
| `howToOrder.steps[].title` | text | ✓ |  |  | Heading of the step. | Título del paso |
| `howToOrder.steps[].text` | text | ✓ |  |  | Paragraph of the step. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Texto del paso |
| `howToOrder.button` | group | ✓ |  |  | Button that starts an order. | Botón de inicio de pedido |
| `howToOrder.button.label` | text | ✓ |  |  | Text of the button; it goes to the shop. | Texto del botón |
| `goals` | group | – |  |  | Goals: routes to choose from. It holds its own words: changing them here does not change the home page. | Tu objetivo |
| `goals.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `goals.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `goals.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `goals.items` | list of group (1 to 4) | ✓ |  |  | One to four goal cards, in order. | Objetivos (each one: Objetivo) |
| `goals.items[].number` | text | – |  |  | Number on the card, e.g. "01". Empty: the card has no number. | Número |
| `goals.items[].title` | text | ✓ |  |  | Heading of the goal. | Título del objetivo |
| `goals.items[].text` | text | ✓ |  |  | Paragraph of the goal. | Texto del objetivo |
| `goals.items[].image` | group | – |  |  | Picture of the goal. | Imagen del objetivo |
| `goals.items[].image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `goals.items[].image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `goals.items[].link` | link | ✓ |  |  | Link to a category or to the shop. | Enlace del objetivo |
| `combos` | group | – |  |  | Combos: the products flagged as combos. The section shows at most 3, in catalog order; the rest are only in the shop. It holds its own words: changing them here does not change the home page. | Combos |
| `combos.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `combos.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `combos.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `combos.link` | link | ✓ |  |  | Link beside the title, to all the combos. | Enlace de la sección |
| `faq` | group | – |  |  | Frequently asked questions. It holds its own words: changing them here does not change the home page. | Preguntas frecuentes |
| `faq.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `faq.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `faq.lead` | text | ✓ |  |  | Paragraph under the title. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Texto |
| `faq.askLabel` | text | ✓ |  |  | Button under the questions; it opens WhatsApp. | Botón de WhatsApp |
| `faq.askMessage` | text | ✓ |  |  | Text of the message that opens in WhatsApp with the question button. Placeholder: {store}. | Mensaje de la pregunta |
| `faq.items` | list of group (1 to 12) | ✓ |  |  | One to twelve questions, in order. The first one is open. | Preguntas (each one: Pregunta y respuesta) |
| `faq.items[].anchor` | text | – |  |  | Name of the question in a link to this page (/contacto/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. It can stay empty. | Ancla |
| `faq.items[].question` | text | ✓ |  |  | Question. | Pregunta |
| `faq.items[].answer` | text | ✓ |  |  | The answer, which opens when the question is tapped. You can use {threshold}, {surcharge} and {store}: the site fills them in. {threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct"). | Respuesta |
| `offers` | group | – |  |  | Offers by WhatsApp: a button that opens the chat with the message ready. It holds its own words: changing them here does not change the home page. | Ofertas por WhatsApp |
| `offers.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `offers.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `offers.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `offers.buttonLabel` | text | ✓ |  |  | Button that opens WhatsApp with the offers message already written. The message is in the WhatsApp settings. | Texto del botón |
| `offers.helper` | text | ✓ |  |  | Small note under the button. | Nota |
| `social` | group | – |  |  | Social networks: Instagram and TikTok. Each one comes from its account in the store settings; with no account, the section is not shown. It holds its own words: changing them here does not change the home page. | Redes |
| `social.eyebrow` | text | ✓ |  |  | Small line above the title. | Antetítulo |
| `social.title` | text | ✓ |  |  | Heading. Words between *asterisks* are emphasized. | Título |
| `social.lead` | text | ✓ |  |  | Paragraph under the title. | Texto |
| `social.instagram` | group | ✓ |  |  | Instagram card. | Instagram |
| `social.instagram.name` | text | ✓ |  |  | Name of the network on the card, e.g. "Instagram". | Nombre de la red |
| `social.instagram.followLabel` | text | ✓ |  |  | Text of the follow button. | Botón seguir |
| `social.instagram.profileLabel` | text | ✓ |  |  | Text of the button that opens the profile. | Botón del perfil |
| `social.instagram.posts` | list of group (3 to 9) | ✓ |  |  | Three to nine latest posts, in order, three to a row. | Publicaciones (each one: Publicación) |
| `social.instagram.posts[].image` | group | – |  |  | Picture of the post. | Imagen de la publicación |
| `social.instagram.posts[].image.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.instagram.posts[].image.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.instagram.posts[].video` | yes/no | – | no |  | Whether the post is a video; it gets a play mark. | Es video |
| `social.tiktok` | group | ✓ |  |  | TikTok card. | TikTok |
| `social.tiktok.name` | text | ✓ |  |  | Name of the network on the card, e.g. "TikTok". | Nombre de la red |
| `social.tiktok.followLabel` | text | ✓ |  |  | Text of the follow button. | Botón seguir |
| `social.tiktok.fallbackLabel` | text | ✓ |  |  | Link to the TikTok profile, shown when the embed is blocked. | Enlace de respaldo |
| `social.tiktok.snapshots` | group | – |  |  | Screenshots of the TikTok widget, shown in the card until the live embed has loaded so the swap is hardly noticed. A width with no screenshot shows the video covers instead. The numbers in a screenshot go stale: the live embed shows the real ones. | Capturas del widget |
| `social.tiktok.snapshots.mobile` | group | – |  |  | Picture of the narrow TikTok card, as on a phone, shown while the live content loads. Use a screenshot of the narrow layout of the TikTok widget. With no picture, the video covers show instead. | Captura estrecha |
| `social.tiktok.snapshots.mobile.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.snapshots.mobile.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.snapshots.desktop` | group | – |  |  | Picture of the wide TikTok card, as on a computer, shown while the live content loads. Use a screenshot of the wide layout of the TikTok widget. With no picture, the video covers show instead. | Captura ancha |
| `social.tiktok.snapshots.desktop.src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.snapshots.desktop.alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |
| `social.tiktok.covers` | list of group (≤ 6) | – | `[]` |  | Up to six video covers, shown in the card until the TikTok embed has loaded, for any width that has no screenshot; empty tiles take the place of any missing. | Portadas de videos (each one: Portada) |
| `social.tiktok.covers[].src` | image | ✓ |  |  | The image file shown here. | Imagen |
| `social.tiktok.covers[].alt` | text | – | `""` |  | Text that describes the image for screen readers. | Texto alternativo |

<!-- /content-model:page-contacts -->

**More on these fields:**

- `sections[].hidden`: the `heading` has no such field.
- `sections[].anchor`: the `map` has none: its anchor is always `mapa`.
- `contact.cards.address.label`: the address and the city come from the settings. Its link goes to the map of this page while the map is shown, else to the store's directions in Google Maps.

### `not-found.yaml` (`template: "not-found"`) (the 404 page)

The page also shows the search box and the first four categories of the catalog (no copy of its own; the chips are the category chips of the shop).

<!-- content-model:page-not-found -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `title` | text | ✓ |  |  | Main heading. | Título |
| `text` | text | ✓ |  |  | Paragraph. | Texto |
| `ctaPrimary` | link | ✓ |  |  | Main button. | Botón principal |
| `ctaSecondary` | link | ✓ |  |  | Second button. | Botón secundario |

<!-- /content-model:page-not-found -->

### `search.yaml` (`template: "search"`) (Búsqueda: the results page at `/buscar/`)

The page lists the products that match `?q=` (the text of the header search and of the bar on the shop pages), best match first. With no text, or one that is too short, it lists every product. The search page is not in the sitemap and asks search engines not to index it. The text of the search field, its hints and its popular terms are in the `search` settings (below).

<!-- content-model:page-search -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `homeLabel` | text | ✓ |  |  | First item of the breadcrumb: the home page, e.g. "Inicio". | Inicio (migas) |
| `breadcrumbLabel` | text | – | `Ruta de navegación` | yes | Accessible name of the breadcrumb, e.g. "Ruta de navegación". | Accesible: ruta |
| `pageLabel` | text | ✓ |  |  | Last item of the breadcrumb: this page, e.g. "Buscar". | Buscar (migas) |
| `eyebrow` | text | ✓ |  |  | Small label above the heading, e.g. "Búsqueda". | Etiqueta superior |
| `title` | text | ✓ |  |  | Main heading, e.g. "Buscar productos". | Título |
| `allLabel` | text | ✓ |  |  | Line above the products while there is no search text, and the page shows every product, e.g. "Todos los productos". | Sin búsqueda |
| `resultCount` | group | ✓ |  |  | Line above the results, with its singular and plural forms. | Conteo de resultados |
| `resultCount.one` | text | ✓ |  |  | Line above the results for exactly one result. {n} is the number and {q} the text searched, e.g. "{n} resultado para «{q}»". | Uno |
| `resultCount.many` | text | ✓ |  |  | Line above the results for any other number. {n} is the number and {q} the text searched, e.g. "{n} resultados para «{q}»". | Varios |
| `shownLabel` | text | ✓ |  |  | Part of the line above the results that says how many are on screen, after the count when not every result is shown. {shown} is that number, e.g. "mostrando {shown}". | Mostrando |
| `emptyText` | text | ✓ |  |  | Message when no product matches. {q} is the text searched and {link} is where the link to the whole shop goes, e.g. "No encontramos resultados para «{q}». Prueba con otra palabra o mira {link}." Keep {link} once. | Sin resultados |
| `emptyLinkLabel` | text | ✓ |  |  | Words of the link in the message, which goes to the whole shop, e.g. "toda la tienda". | Enlace de sin resultados |
| `minCharsHint` | text | ✓ |  |  | Line shown instead of the result count while the text searched is too short; the page shows every product. {min} is the fewest letters, e.g. "Escribe al menos {min} letras para buscar." | Pista: escribe más letras |
| `loadErrorText` | text | ✓ |  |  | Line shown instead of the result count when the search could not be loaded in time; the page lists every product, e.g. "No pudimos cargar la búsqueda. Mostramos todos los productos." | Error de carga |
| `relevanceLabel` | text | ✓ |  |  | Name of the first sort option while a text is searched: the best match first, e.g. "Relevancia". With no search text the first option keeps the name it has on the Tienda page. | Orden: relevancia |

<!-- /content-model:page-search -->

**More on these fields:**

- `resultCount`: `{n}` becomes the number of results and `{q}` the text searched.

### `info.yaml` (`template: "info"`) (the words around the information pages)

<!-- content-model:page-info -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `homeLabel` | text | ✓ |  |  | First item of the breadcrumb: the home page, e.g. "Inicio". | Inicio (migas) |
| `breadcrumbLabel` | text | – | `Ruta de navegación` | yes | Accessible name of the breadcrumb, e.g. "Ruta de navegación". | Accesible: ruta |
| `askTitle` | text | ✓ |  |  | Heading of the box with the WhatsApp button, beside the text. | Caja de dudas: título |
| `askText` | text | ✓ |  |  | Line under that heading. | Caja de dudas: texto |
| `askLabel` | text | ✓ |  |  | Text of the WhatsApp button. | Caja de dudas: botón |
| `askMessage` | text | ✓ |  |  | Text the WhatsApp chat opens with. Placeholders: {store}, the store name. | Caja de dudas: mensaje |
| `moreTitle` | text | ✓ |  |  | Heading of the list of the other information pages. With no other shown page the list is left out. | Lista de otras páginas: título |

<!-- /content-model:page-info -->

**More on these fields:**

- `askText`: the placeholders are the store values (`{store}`, `{city}`, `{threshold}`, `{surcharge}`).

---

## Settings

The settings are one collection, `settings`: one YAML file per group in `src/content/settings/`, read on each render through `src/lib/settings` (D14). Each file starts with `kind`, the group's name, which the schema uses to pick the group (`src/lib/settings/schema.ts`; each group's fields are in `src/lib/settings/schemas/<kind>.ts`, for example `store.ts` and `nav-drawer.ts`, and the helpers they share are in `src/lib/settings/shared.ts`). Keep `kind` as it is: the file name must equal it. All keys are required, except the ones with a default (the `Default` column), and every key is a text or a number unless the table says otherwise (the `analytics` group is the exception: every key is optional; so are `address`, `hours`, `tiktok`, `instagram`, `linktree`, `location`, `mapEmbedUrl` and `reviewUrl` of `store`, `phone` of `whatsapp` and the two verification tokens of `site`, as their rows say).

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

<!-- content-model:settings-store -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `city` | text | ✓ |  |  | City line of the footer and the contact block; also what the placeholder {city} shows in copy. Address, city, locality and map location change together. | Ciudad |
| `locality` | text | – |  |  | The city alone, without the country (for example, Quito), which Google and maps read as part of the store address. It is not shown on the site. Optional: empty uses the city line. Address, city, locality and map location change together. | Localidad para buscadores |
| `countryCode` | text | – |  |  | The two letters of the store's country, in capitals (EC for Ecuador). Google and maps read them as part of the address, and they are added to the store name when someone installs the site as an app. Optional. It does not change what the pages show. | Código de país |
| `phone` | text | ✓ |  |  | The business phone: digits only, country code first (593…, not 09…), 8 to 15 digits. Shown on the contact phone card and in the structured data for search engines. Also receives the WhatsApp orders, unless the WhatsApp settings name another number. | Teléfono de la tienda (solo dígitos, con código de país) |
| `address` | text | – |  |  | Street address, in the footer and the contact block. Empty: the address card and the footer address are gone, and the structured data has no street. Address, city, locality and map location change together. | Dirección |
| `hours` | text | – |  |  | Opening hours line, in the contact block. Empty: the hours card and the footer line are gone, and the structured data has no hours. | Horario |
| `tiktok` | group | – |  |  | TikTok account. Empty (handle and link): the TikTok card on the contact page, its footer link, its card on the home page and its structured data are gone. If Instagram has no account either, the social section of the home page is not shown. | TikTok |
| `tiktok.handle` | text | – |  |  | TikTok handle, as shown on the site. With the link empty, the account is not shown. | Usuario de TikTok |
| `tiktok.url` | text | – |  |  | TikTok profile link (https only). With the handle empty, the account is not shown. | Enlace de TikTok |
| `instagram` | group | – |  |  | Instagram account. Empty (handle and link): the Instagram card on the contact page, its footer link, its posts and buttons on the home page and its structured data are gone. If TikTok has no account either, the social section of the home page is not shown. | Instagram |
| `instagram.handle` | text | – |  |  | Instagram handle, as shown on the site. With the link empty, the account is not shown. | Usuario de Instagram |
| `instagram.url` | text | – |  |  | Instagram profile link (https only). With the handle empty, the account is not shown. | Enlace de Instagram |
| `linktree` | text | – |  |  | Link page URL (Linktree), https only. Nothing on the site shows it yet: empty changes nothing. | Enlace de Linktree |
| `freeShippingThreshold` | number ≥ 0 | – |  |  | Subtotal in dollars from which shipping is free; 0 = always free. Empty: the store has no free shipping, and the free-shipping badges (product, shop and cards), the free-shipping bar and the empty-cart free-shipping line, and the free-shipping line of the WhatsApp message are gone. Any other text that writes {threshold} stops saving or publishing: change those texts first, then empty the amount. | Envío gratis desde |
| `cardSurchargePct` | number ≥ 0 | – |  |  | Card surcharge in percent, 0 or more. Empty: the store charges no surcharge; the site computes nothing with this number, it only writes it where a text puts {surcharge}, and those texts stop saving or publishing: change those texts first, then empty the amount. | Recargo con tarjeta (%) |
| `healthDisclaimer` | text | – |  |  | Notice at the bottom of every page, in the footer. Optional: empty shows nothing. | Aviso de salud |
| `businessLine` | text | – |  |  | In a few words, in lower case and without a final period (for example, coffee beans). Shows in the description seen when someone installs the site as an app, between the store name and the city. Optional: empty leaves only the name and the city. | Qué vende la tienda |
| `orderPrefix` | text | – |  |  | The start of the code of each WhatsApp order (with TD, the code is TD-1219-K7QX). 1 to 6 capital letters or digits, with no hyphen. Optional: empty starts the code with the date. Orders already sent keep their code. | Letras del código de pedido |
| `location` | group | – |  |  | Store coordinates: the contact map puts the pin on that point, and the directions button opens the route to it. Empty: the map uses the fallback link of the site, if there is one, and the button searches the address (with no address, the button is gone). Copy from Google Maps: right-click the pin. | Ubicación en el mapa (opcional) |
| `location.lat` | number -90 to 90 | – |  |  | Latitude, in degrees from -90 to 90. Copy from Google Maps: right-click the pin. | Latitud |
| `location.lng` | number -180 to 180 | – |  |  | Longitude, in degrees from -180 to 180. Copy from Google Maps: right-click the pin. | Longitud |
| `mapEmbedUrl` | text | – |  | yes | The map shown on the contact page when "Location" is empty. Paste a Google Maps embed link (https only), for example https://www.google.com/maps?q=latitude,longitude&output=embed with the numbers of the store. The short "Share" link does not work. Empty, with no location: there is no map, and the map section, its "Cómo llegar" button and the address link to it are gone. Address, city, locality and map location change together. | Enlace del mapa |
| `reviewUrl` | text | – |  |  | Link where customers leave a Google review (the one the QR code and the follow-up message point to). Optional: nothing on the site shows it yet. Leave empty if unknown. | Enlace para dejar una reseña |

<!-- /content-model:settings-store -->

**More on these fields:**

- `locality`: it is the `addressLocality` of the structured data.
- `phone`: `593963744467` is the store's real number. The contact card shows it as `0963744467`, with a `tel:` link.
- `hours`: shown in the contact block of the footer and on the contact page.
- `tiktok.url`: empty or missing, the TikTok card on the contact page, its footer link, its card on the home page and its structured data are left out.
- `instagram.url`: empty or missing, the Instagram card on the contact page, its footer link, its posts and buttons on the home page and its structured data are left out.
- `businessLine`: the web manifest's description reads "Tienda en línea de {name}: {businessLine}, {city}."
- `location`: `lat` (number, -90 to 90) and `lng` (number, -180 to 180), both or neither.

**A store without free shipping or card surcharge.** The two values are independent. Without `freeShippingThreshold` the site leaves out, on its own, the free-shipping badges (product cards, product page, shop and category headers), the cart's free-shipping bar, the empty cart's `emptyLine2` and the free-shipping line of the WhatsApp message (`shippingFreeNote`); the message and the cart still say `shippingPendingNote` and `shippingPendingValue`. Those four texts (`freeShippingBadge` in `product.yaml` and `collection.yaml`, `emptyLine2`, `shippingFreeNote`) may keep their `{threshold}`. Every other page or settings text that names `{threshold}` or `{surcharge}` while its value is not set stops the build (and the CMS preview) with a message naming the file and the field. A promise written in plain words ("Envío gratis") is not detected: review the copy.

The home and contact pages also describe the store to search engines and maps as a schema.org `Store` (JSON-LD, `src/lib/seo/local-business.ts`). It is built from these settings, not from fields of its own: the name (`site.name`), the site address, the logo, the phone (`phone` of `store.yaml`, the business phone, written `+593…`; not the WhatsApp order number), the address (`address`, and `locality` or else `city`, and `countryCode`), `location` (as `geo`, the coordinates, when set), `instagram.url` and `tiktok.url` (as `sameAs`). `hours` becomes `openingHours` (`Mo-Fr 09:00-17:00`) only when it has exactly the shape `Lunes a viernes, 9:00 a 17:00` (one day or one range of days, then one time range); any other text is left out of the JSON-LD, never guessed, and still shows on the page. A field the settings do not have is left out, and so is an empty `address`, `hours` or `location`, or a social account without both its handle and its link. After a deploy, check the page with Google's Rich Results Test.

### `whatsapp.yaml`: WhatsApp checkout (`kind: "whatsapp"`; the default checkout, `CHECKOUT_PROVIDER=whatsapp`)

Every text here also takes `{store}`, besides the placeholders its row names.

<!-- content-model:settings-whatsapp -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `phone` | text | – |  |  | Leave empty to use the store's phone. If set: digits only, country code first (593…, not 09…), 8 to 15 digits. Every WhatsApp link is built from it. | Número de WhatsApp (opcional) |
| `testPhone` | text | – |  |  | Orders sent from the CMS and from the test site go to this number and not to the store's. To try with the store's own number, write it here too. Empty: they go to a fixed test number. Digits only, country code first (593…), 8 to 15 digits. | Número de prueba |
| `header` | text | ✓ |  |  | First line of the order message. Placeholder: {store}, the store name. | Saludo |
| `orderRefTemplate` | text | – | `Pedido: {ref}` | yes | Line after the header of a cart order, with its reference. Placeholder: {ref}. May be empty: the message then has no reference line. | Línea del pedido |
| `orderStatusTemplate` | text | ✓ |  |  | First line of the message that asks about a past order, which says it is not a new one. Placeholders: {store}, the store name, {ref}, the order reference, {date} (dd/MM) and {time} (HH:mm), when the order was sent. | Mensaje de consulta de pedido |
| `orderStatusDetailHeading` | text | ✓ |  |  | Line above the items in the message that asks about a past order, with one blank line above it. May be empty: the items then follow the first line. | Encabezado del detalle |
| `greetingTemplate` | text | ✓ |  |  | Opening text of the WhatsApp button on the home page. Placeholder: {store}, the store name. | Saludo del botón de inicio |
| `lineTemplate` | text | – | `- {qty} × {title} ({variant}) — {lineTotal} · {sku}` | yes | One line per item of the order. Starts with "- " (a list item in WhatsApp) and ends with the code. Placeholders: {qty} {title} {variant} {sku} {unitPrice} {lineTotal}. | Línea de producto |
| `lineTemplateNoVariant` | text | – | `- {qty} × {title} — {lineTotal} · {sku}` | yes | Same as the item line, for products without variants (no {variant}). | Línea de producto sin variante |
| `totalTemplate` | text | – | `Total: {total}` | yes | Total line of the order. Placeholder: {total}. | Línea del total |
| `shippingFreeNote` | text | ✓ |  |  | Shipping line when the subtotal reaches the free-shipping threshold. Placeholder: {threshold}. The {threshold} amount is edited in "Free shipping threshold", in the store settings. | Envío gratis |
| `shippingPendingNote` | text | ✓ |  |  | Shipping line below the threshold, and always when the store has no free shipping. | Envío pendiente |
| `contactTemplate` | text | ✓ |  |  | Message from the contact form when the person types a name. Placeholders: {store} {name} {message}. | Mensaje de contacto |
| `contactTemplateNoName` | text | ✓ |  |  | Message from the contact form when the name is left empty. Placeholders: {store} {message}. | Mensaje de contacto sin nombre |
| `offersTemplate` | text | ✓ |  |  | Message that opens in WhatsApp when the offers button is tapped. Placeholder: {store}, the store name. | Mensaje de ofertas |
| `footer` | text | ✓ |  |  | Last line of the order message. May be empty. | Despedida |
| `missingPhoneMessage` | text | – | `El pedido por WhatsApp aún no está configurado: añade el número de la tienda en los ajustes de WhatsApp.` | yes | Error shown in place of the checkout link when no number is set. | Aviso sin número |

<!-- /content-model:settings-whatsapp -->

**More on these fields:**

- `phone`: every WhatsApp link is built from the resolved number (`resolveWhatsAppPhone`). A preview build (a branch other than `main`) and the CMS preview (`CMS_PREVIEW`) send to `testPhone` while the pages keep showing the store's number; the live site never reads `testPhone`.
- `testPhone`: empty, a preview sends to `593986424406` (`TEST_WHATSAPP_PHONE`), never to the store's number. It may be the store's number, to try with it. A build of `main` fails if the number resolves to it, or if this store `phone` is it (the contact page shows the store's phone even when the WhatsApp settings name another number).
- `contactTemplateNoName`: the same message without the "Soy {name}." sentence.

### `site.yaml` (`kind: "site"`)

<!-- content-model:settings-site -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | text | ✓ |  |  | Store name, written once here. Other copy names it with the placeholder {store}; the footer shows it as the logo text. | Nombre de la tienda |
| `titleSeparator` | text | – | `—` | yes | Goes between the page name and the store name in the browser tab: "About — BioFitPro". | Separador del título |
| `defaultTitle` | text | ✓ |  |  | Browser-tab title of the home page and of pages that set none. Placeholder: {store}. | Título de la página de inicio |
| `defaultDescription` | text | ✓ |  |  | Search and share text of pages that set none. Placeholder: {city}, the store city. | Descripción por defecto |
| `shareImageAlt` | text | ✓ |  |  | Text that describes the default share image, for screen readers and link previews. Placeholder: {city}, the store city. | Texto alternativo de la imagen para compartir |
| `newTabHint` | text | – | `(se abre en una pestaña nueva)` | yes | Hint, with its parentheses, that screen readers hear after the text of a link that opens in a new tab. It is not shown on the page. | Aviso de pestaña nueva |
| `googleSiteVerification` | text | – |  |  | Google Search Console verification: only the token (the content of the google-site-verification tag), not the whole tag. Optional: leave empty if the site is verified through DNS. | Verificación de Google Search Console |
| `bingSiteVerification` | text | – |  |  | Bing Webmaster Tools verification: only the token (the content of the msvalidate.01 tag), not the whole tag. Optional: leave empty if the site is verified another way. | Verificación de Bing Webmaster Tools |

<!-- /content-model:settings-site -->

**More on these fields:**

- `shareImageAlt`: the default share image is `src/assets/site/share-image.jpg`.
- `newTabHint`: it is heard after the links that open in a new tab: the Button with `external`, the footer's WhatsApp, Instagram and TikTok links, and the contact cards.
- `googleSiteVerification`, `bingSiteVerification`: when set, every page carries the tag.

### `announcement.yaml` (`kind: "announcement"`): the bar above the header

<!-- content-model:settings-announcement -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `text` | text | ✓ |  |  | Text of the bar above the header. *word* is drawn in the accent color. Placeholder: {threshold}. The {threshold} amount is edited in "Free shipping threshold", in the store settings. | Anuncio |
| `phoneText` | text | – |  |  | Shorter text of the bar on phones, where it must fit one line. *word* is drawn in the accent color. Placeholder: {threshold}. May be empty: phones then show the text above. The {threshold} amount is edited in "Free shipping threshold", in the store settings. | Anuncio en el teléfono |
| `show` | yes/no | – | yes |  | Shows the bar above the header. On by default: a missing value also shows it. Off: no bar is drawn and the page starts at the header. | Mostrar barra |

<!-- /content-model:settings-announcement -->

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

<!-- content-model:settings-header -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `nav` | list of link (1 to 8) | ✓ |  |  | Links of the main menu, in the order they show. From 1 to 8. Long names may not all fit the desktop bar: if they do not, the publish says so. If they do not fit a medium-sized screen, the menu button shows there instead. A link to /tienda/combos/ shows only when the catalog has combos. | Menú principal (each one: Enlace) |
| `whatsappLabel` | text | ✓ |  |  | Label of the WhatsApp button. | Botón de WhatsApp |
| `skipLabel` | text | – | `Saltar al contenido` | yes | Label of the link that jumps past the header to the page content; it shows only when it has keyboard focus. | Enlace: saltar al contenido |
| `aria` | group | – |  | yes | Screen-reader names of the header controls. | Nombres accesibles |
| `aria.logo` | text | – | `{store}, ir al inicio` | yes | Screen-reader name of the logo link. Placeholder: {store}. | Accesible: logo |
| `aria.nav` | text | – | `Principal` | yes | Screen-reader name of the main menu. | Accesible: menú principal |
| `aria.cart` | text | – | `Abrir carrito` | yes | Screen-reader name of the cart button. | Accesible: carrito |
| `aria.menu` | text | – | `Abrir menú` | yes | Screen-reader name of the menu button on small screens. | Accesible: menú |
| `theme` | group | – |  | yes | Screen-reader names of the light and dark theme button. | Tema claro y oscuro |
| `theme.toLight` | text | – | `Activar modo claro` | yes | Screen-reader name of the theme button while the page is dark. | Accesible: modo claro |
| `theme.toDark` | text | – | `Activar modo oscuro` | yes | Screen-reader name of the theme button while the page is light. | Accesible: modo oscuro |

<!-- /content-model:settings-header -->

**More on these fields:**

- `nav`: the desktop and phone menus both take this list. The limit of 8 is `MAX_MENU_LINKS` in `src/lib/settings/schemas/header.ts`. Whether the links fit the desktop bar depends on their letters: from 821 px, else 1024 px, else 1200 px, else the publish stops.

### `footer.yaml` (`kind: "footer"`)

<!-- content-model:settings-footer -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `tagline` | text | ✓ |  |  | Line under the logo in the footer. | Lema |
| `whatsappButton` | text | ✓ |  |  | Label of the WhatsApp button in the footer. | Botón de WhatsApp |
| `shopTitle` | text | ✓ |  |  | Heading of the shop column. | Título: tienda |
| `shopAllLabel` | text | ✓ |  |  | Link under the shop links on the phone, to the whole shop. | Enlace: ver toda la tienda |
| `helpTitle` | text | ✓ |  |  | Heading of the help column. | Título: ayuda |
| `help` | list of link | – | `[]` |  | Links of the help column, in the order they show. A link to a home page question (/#name) opens it when it is shown; otherwise it goes to the questions. With no links, the column is not shown. | Enlaces de ayuda (each one: Enlace) |
| `contactTitle` | text | ✓ |  |  | Heading of the contact column. | Título: contacto |
| `whatsappLabel` | text | ✓ |  |  | Caption before the WhatsApp number. | Etiqueta: WhatsApp |
| `instagramLabel` | text | ✓ |  |  | Caption before the Instagram handle. | Etiqueta: Instagram |
| `tiktokLabel` | text | ✓ |  |  | Caption before the TikTok handle. | Etiqueta: TikTok |
| `legalLine` | text | ✓ |  |  | Legal line at the bottom. Placeholders: {year}, {store}. | Línea legal |

<!-- /content-model:settings-footer -->

### `nav-drawer.yaml` (`kind: "nav-drawer"`): the menu on small screens

<!-- content-model:settings-nav-drawer -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `ariaDrawer` | text | – | `Navegación` | yes | Screen-reader name of the menu panel. | Accesible: menú |
| `ariaNav` | text | – | `Principal` | yes | Screen-reader name of the menu links. | Accesible: navegación |
| `ariaClose` | text | – | `Cerrar menú` | yes | Screen-reader name of the close button. | Accesible: cerrar |
| `cartLabel` | text | ✓ |  |  | Label of the menu button that opens the cart. | Botón: carrito |

<!-- /content-model:settings-nav-drawer -->

### `cart.yaml` (`kind: "cart"`): the cart drawer

<!-- content-model:settings-cart -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `title` | text | ✓ |  |  | Heading of the cart drawer. | Título del carrito |
| `ariaDrawer` | text | – | `Carrito de compras` | yes | Screen-reader name of the cart drawer. | Accesible: carrito |
| `clearLabel` | text | ✓ |  |  | Label of the button that empties the cart. | Vaciar |
| `ariaClear` | text | – | `Vaciar carrito` | yes | Screen-reader name of the empty-cart button. | Accesible: vaciar |
| `ariaClose` | text | – | `Cerrar carrito` | yes | Screen-reader name of the close button. | Accesible: cerrar el carrito |
| `priceChanged` | text | – | `Cambió el precio: {title} ahora cuesta {price}` |  | Note in the cart when the price of a saved product changed. Placeholders: {title}, the product and its flavor, and {price}, the new price of one unit. | Aviso de precio nuevo |
| `itemRemoved` | text | – | `Se quitó {title}: ya no está disponible` |  | Note in the cart when a saved product sold out or is no longer sold and was taken out. Placeholder: {title}, the product and its flavor. | Aviso de producto agotado |
| `unitPriceLabel` | text | ✓ |  |  | Price of one unit, shown after the name of a line with two or more units, and only when it fits on the name's last line. Placeholder: {price}, for example $24.99. | Precio por unidad |
| `ariaRemove` | text | – | `Quitar {title} del carrito` | yes | Screen-reader name of the remove button of a line. Placeholder: {title}. | Accesible: quitar |
| `ariaDecrease` | text | – | `Reducir cantidad de {title}` | yes | Screen-reader name of the minus button of a line. Placeholder: {title}. | Accesible: restar |
| `ariaIncrease` | text | – | `Aumentar cantidad de {title}` | yes | Screen-reader name of the plus button of a line. Placeholder: {title}. | Accesible: sumar |
| `undoRemoved` | text | – | `Se quitó {title}` |  | Line shown after a product is removed from the cart, beside the undo button. Placeholder: {title}. | Producto quitado |
| `undoLabel` | text | – | `Deshacer` |  | Label of the button that puts back what was just removed from the cart. | Deshacer |
| `freeShippingRemaining` | text | ✓ |  |  | Free-shipping bar below the threshold, short enough to share one line with the bar on a phone. Placeholder: {remaining}, the money still missing. | Faltan para envío gratis |
| `showSubtotal` | yes/no | ✓ |  |  | Show the Subtotal row above Shipping and Total. Off by default: shipping is not added, so the Total is the same amount. | Mostrar subtotal |
| `subtotalLabel` | text | ✓ |  |  | Label of the subtotal. | Subtotal |
| `shippingLabel` | text | ✓ |  |  | Label of the shipping row. | Envío |
| `shippingPendingValue` | text | ✓ |  |  | Shipping value below the threshold, and always when the store has no free shipping. | Envío: pendiente |
| `totalLabel` | text | ✓ |  |  | Label of the total. | Total |
| `showPaymentNote` | yes/no | ✓ |  |  | Show the payment note right under the Total (not on the sent screen). | Mostrar nota de pago |
| `paymentNote` | text | ✓ |  |  | Payment note under the Total, in small print. Shown when showPaymentNote is on. Placeholder: {surcharge}, the card surcharge in percent. The {surcharge} number is edited in "Card surcharge pct", in the store settings. | Nota de pago |
| `checkoutLabel` | text | ✓ |  |  | Label of the checkout button (WhatsApp). | Botón finalizar compra |
| `checkoutPreparing` | text | – | `Preparando pedido…` | yes | Button text while a hosted checkout loads. | Preparando pago |
| `checkoutFailedPrefix` | text | – | `No se pudo completar el pedido: ` | yes | Text before the error when the checkout fails. | Prefijo de error |
| `checkoutUnavailable` | text | – | `El pedido no está disponible en este momento.` | yes | Message when no checkout is connected. | Sin checkout |
| `continueLabel` | text | ✓ |  |  | Label of the button that closes the cart and keeps shopping. | Seguir comprando |
| `ordersHeading` | text | ✓ |  |  | Text of the row that opens the table of earlier orders under the cart buttons; the table is closed when the cart opens (the newest three, each kept 24 hours; on the sent screen the order just sent is not listed). Placeholder: {count}, how many orders there are. | Pedidos anteriores |
| `orderStatusLabel` | text | ✓ |  |  | Label of the link on each row of the earlier orders that opens WhatsApp with a message asking about that order. | Consultar pedido |
| `ariaOrderStatus` | text | – | `Consultar pedido {ref} por WhatsApp` | yes | Accessible name of each order-row link. Placeholder: {ref}, the order reference. | Consultar pedido por WhatsApp |
| `freeShippingDone` | text | ✓ |  |  | Free-shipping bar once the subtotal reaches the threshold. | Envío gratis (barra) |
| `shippingFreeValue` | text | ✓ |  |  | Shipping value from the threshold on. | Envío: gratis |
| `emptyLine1` | text | ✓ |  |  | Heading of an empty cart, under the icon. | Carrito vacío (título) |
| `emptyLine2` | text | ✓ |  |  | Line under the heading of an empty cart. Placeholder: {threshold}. Not shown when the store has no free shipping ("Free shipping threshold" empty). The {threshold} amount is edited in "Free shipping threshold", in the store settings. | Carrito vacío (envío gratis) |
| `emptyButtonLabel` | text | ✓ |  |  | Label of the button of an empty cart that goes to the shop. The first four categories show under it. | Carrito vacío (botón) |
| `undoCleared` | text | – | `Se vació el carrito` |  | Line shown after the cart is emptied, beside the undo button. | Carrito vaciado |
| `sentTitle` | text | ✓ |  |  | Title shown in the cart once the order has been sent to WhatsApp. | Pedido enviado: título |
| `sentSummaryMore` | text | ✓ |  |  | Line under the first three lines of the sent order summary when the order has more lines. Placeholder: {count}, how many lines are not listed. | Pedido enviado: y N más |
| `sentBody` | text | ✓ |  |  | Text under the order summary once the order has been sent to WhatsApp. | Pedido enviado: texto |
| `sentReopenLabel` | text | ✓ |  |  | Label of the button that opens WhatsApp again with the same order message. | Abrir WhatsApp de nuevo |
| `sentRestoreLabel` | text | ✓ |  |  | Label of the small link that puts the sent order back in the cart. | Recuperar mi carrito |

<!-- /content-model:settings-cart -->

**More on these fields:**

- `ordersHeading`: each earlier order is one row, with its reference, its time and the status link (`orderStatusLabel`).

### `product-card.yaml` (`kind: "product-card"`): the product card

<!-- content-model:settings-product-card -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `addLabel` | text | ✓ |  |  | Visible text of the quick-add button on a card, before the plus icon, e.g. "Agregar". A sold-out card shows the sold-out badge text instead. | Texto de agregar |
| `chooseFlavorLabel` | text | ✓ |  |  | Visible text of the button of a product with flavors, before the arrow icon, on a wide card, e.g. "Elegir sabor". | Texto de elegir sabor |
| `chooseOptionLabel` | text | ✓ |  |  | Visible text of the button of a product with options (when its variants are not flavors), before the arrow icon, on a wide card, e.g. "Elegir opción". | Texto de elegir opción |
| `chooseShortLabel` | text | ✓ |  |  | Visible text of the button of a product with choices on a narrow card (two columns on a phone), before the arrow icon, e.g. "Elegir". | Texto de elegir corto |
| `ariaAdd` | text | – | `Agregar {title} al carrito` | yes | Screen-reader name of the add button. Placeholder: {title}. | Accesible: agregar |
| `ariaChoose` | text | – | `Elegir opciones de {title}` | yes | Screen-reader name of the link to a product with choices (it opens the product page). Placeholder: {title}. | Accesible: elegir opciones |
| `ariaSoldOut` | text | – | `{title}: agotado` | yes | Screen-reader name of a sold-out product. Placeholder: {title}. | Accesible: agotado |
| `fromLabel` | text | ✓ |  |  | Word before the price when the options cost more than the lowest price, e.g. "Desde". | Precio desde |
| `brandFallback` | text | – | `{store}` |  | Brand line of a card whose product has no brand, e.g. a combo. Placeholder: {store}, the store name. Empty: the line stays empty. | Marca de respaldo |
| `badges` | group | ✓ |  |  | Labels of the badges on the product photo. | Insignias |
| `badges.combo` | text | ✓ |  |  | Badge of a combo. | Insignia: combo |
| `badges.oferta` | text | ✓ |  |  | Badge of a product on offer. | Insignia: oferta |
| `badges.envio` | text | ✓ |  |  | Badge of a product with free shipping. | Insignia: envío gratis |
| `badges.agotado` | text | ✓ |  |  | Badge of a sold-out product. | Insignia: agotado |
| `counts` | group | ✓ |  |  | Counts in the line under a product name and on the category tiles. {n} becomes the number. | Conteos |
| `counts.flavor` | group | ✓ |  |  | Number of flavors, e.g. "{n} sabores". | Conteo de sabores |
| `counts.flavor.one` | text | ✓ |  |  | Text for exactly one. Placeholder: {n}. | Uno |
| `counts.flavor.many` | text | ✓ |  |  | Text for any other number. Placeholder: {n}. | Varios |
| `counts.option` | group | ✓ |  |  | Number of options, e.g. "{n} opciones". | Conteo de opciones |
| `counts.option.one` | text | ✓ |  |  | Text for exactly one. Placeholder: {n}. | Uno |
| `counts.option.many` | text | ✓ |  |  | Text for any other number. Placeholder: {n}. | Varios |
| `counts.product` | group | ✓ |  |  | Number of products on a category tile, e.g. "{n} productos". | Conteo de productos |
| `counts.product.one` | text | ✓ |  |  | Text for exactly one. Placeholder: {n}. | Uno |
| `counts.product.many` | text | ✓ |  |  | Text for any other number. Placeholder: {n}. | Varios |
| `counts.more` | text | ✓ |  |  | Text after the first products of a combo on its card, with how many are left out. {n} becomes the number, e.g. "+{n}". | Combo: productos de más |

<!-- /content-model:settings-product-card -->

**More on these fields:**

- `addLabel`: a sold-out card shows `badges.agotado` instead.
- `brandFallback`: its default is `{store}`, so the card shows the store name. The product page and its structured data never use it.

The "Envío gratis" badge (`badges.envio`) appears on its own on products whose price reaches `freeShippingThreshold` in `store.yaml`; no product field sets it.

### `search.yaml` (`kind: "search"`): product search

<!-- content-model:settings-search -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `openLabel` | text | – | `Buscar productos` | yes | Screen-reader name of the header button that opens the search. | Accesible: abrir búsqueda |
| `closeLabel` | text | – | `Cerrar búsqueda` | yes | Screen-reader name of the button that closes the search. | Accesible: cerrar búsqueda |
| `inputLabel` | text | – | `Buscar productos` | yes | Label of the search field. Screen readers read it; it may be hidden on screen. | Campo de búsqueda |
| `placeholder` | text | ✓ |  |  | Hint text inside the empty search field. | Texto del campo |
| `escHint` | text | – | `Esc` | yes | Key hint on the search field that closes it, e.g. "Esc". | Atajo para cerrar |
| `ariaClear` | text | – | `Borrar búsqueda` | yes | Screen-reader name of the button that empties the field. | Accesible: borrar búsqueda |
| `resultsLabel` | text | – | `Resultados de la búsqueda` | yes | Screen-reader name of the list of results. | Accesible: resultados |
| `popularLabel` | text | ✓ |  |  | Heading of the popular terms, shown while the field is empty. | Título: populares |
| `categoriesLabel` | text | ✓ |  |  | Heading of the category links, shown while the field is empty. | Título: categorías |
| `popular` | list of text (0 to 8) | ✓ |  |  | Popular search terms, shown as buttons while the field is empty: 0 to 8, each a non-empty text, e.g. "proteína". | Términos populares (each one: Término) |
| `emptyText` | text | ✓ |  |  | Message when no product matches. Placeholder: {q}, the text the buyer typed. | Sin resultados |
| `resultCount` | group | ✓ |  |  | Result count in the heading of the results, e.g. "{n} resultados". | Conteo de resultados |
| `resultCount.one` | text | ✓ |  |  | Text for exactly one. Placeholder: {n}. | Uno |
| `resultCount.many` | text | ✓ |  |  | Text for any other number. Placeholder: {n}. | Varios |
| `viewAllBaseLabel` | text | – | `Ver todos los resultados` | yes | Text of the link to the full list before the number of results is known. No placeholder: the site swaps it for the text with the count once there are results. | Enlace: ver todos (sin cantidad) |
| `viewAllTopLabel` | text | – |  |  | Text of the link beside the result count, at the top of the results, to the full list. Shown only when more results match than the list holds. Empty: the site uses a general one, such as "Ver todos los resultados". | Enlace: ver todos junto al conteo |
| `viewAllLabel` | text | ✓ |  |  | Link under the results to the full list. Placeholder: {n}, the number of results. | Enlace: ver todos |
| `minCharsHint` | text | ✓ |  |  | Hint shown while fewer letters than the minimum are typed. Placeholder: {min}, the minimum. | Pista: escribe más letras |

<!-- /content-model:settings-search -->

**More on these fields:**

- `viewAllBaseLabel`: no placeholder: the site swaps it for `viewAllLabel` once there are results. A new or changed settings field needs the CMS bundle rebuilt.
- `viewAllTopLabel`: left out or empty, the site uses `viewAllBaseLabel`.

### `analytics.yaml` (`kind: "analytics"`): measurement, off until set

Every key is optional, and the file itself may be missing (the layer is then off). Nothing is measured unless the production build also has `ANALYTICS=on` (see [features.md](features.md), section 8). An empty value is the same as a missing one. IDs are checked against their format (the schema refuses a wrong one, and a wrong one that slips in switches its service off); an ID is public, as it is in every page that uses the service.

<!-- content-model:settings-analytics -->

| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- | --- | --- | --- |
| `ga4Id` | text | – |  |  | Google Analytics 4 measurement ID, like G-ABC123XYZ9. Leave empty to keep Google Analytics off. | ID de Google Analytics 4 |
| `metaPixelId` | text | – |  |  | Meta Pixel ID: digits only. Leave empty to keep the Meta Pixel off. | ID del Pixel de Meta |
| `tiktokPixelId` | text | – |  |  | TikTok Pixel ID: capital letters and digits. Leave empty to keep the TikTok Pixel off. | ID del Pixel de TikTok |
| `consentRequired` | yes/no | – | no | yes | Waits for the visitor's permission before measuring visits. On: no service loads or sends an event until the visitor accepts; there is no consent banner yet, so leave it off until one exists. Measuring also has to be switched on for the published site; the developer does that. | Pedir consentimiento |

<!-- /content-model:settings-analytics -->

**More on these fields:**

- `ga4Id`: `G-` and 6 to 14 capital letters or digits, e.g. `G-ABC123XYZ9`.
- `metaPixelId`: 10 to 20 digits.
- `tiktokPixelId`: 10 to 30 capital letters or digits.

### `sku.json`: SKU format (a data file, not in the collection)

`src/data/settings/sku.json` stays a build-time data file: the content config and the commerce modules read it (`buildTimeFields` in the CMS). It is not a settings group and has no `kind`.

| Key | Type | Explanation | Etiqueta (ES) |
| --- | --- | --- | --- |
| `prefix` | text | The store's SKU prefix, e.g. `BFP`. Changing it invalidates every existing SKU. | Prefijo de SKU |
| `minDigits` | integer | Minimum digits of the SKU number, zero-padded (3 → `001`). | Dígitos del número |
