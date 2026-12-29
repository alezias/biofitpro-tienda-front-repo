/**
 * The catalog schema, shared by every source that fills the `products` and
 * `categories` content collections (Markdown/YAML files, or the Shopify loader).
 * It mirrors `Product` and `Collection` in ./types.ts; the content provider
 * (./content.ts) maps entries back to those types.
 *
 * Two fields depend on the source, so the schema is built by a factory:
 * - image `src`: Astro's `image()` for local files (optimized, and the CMS media
 *   picker works on it), or a plain URL string for remote images (Shopify CDN).
 * - product → category links: `reference('categories')` for local files (the CMS
 *   offers a picker), or plain handles for Shopify.
 *
 * Every field carries its label and help in Spanish and English (../content-text.ts); the factory
 * takes the language the schema is built for.
 */
import { z } from 'astro/zod';
import { message, requiredError } from '../content-messages';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
  labeler,
} from '../content-text';
import { ICON_NAMES } from './icons';
import {
  CATEGORY_CODE,
  type SkuSettings,
  skuNumberExample,
  skuPatterns,
} from './sku';

/** Anything that parses to an image source: Astro's ImageMetadata or a URL string. */
type ImageSrc = z.ZodType<{ src: string } | string>;
/** A link to a catalog entry: a `reference()` for local files, or plain text holding the handle (Shopify). */
export type CatalogRef = z.ZodType<{ collection: string; id: string } | string>;

/**
 * `sku`: when given, SKUs must follow the store's format (./sku.ts). Local catalogs pass it; a remote
 * catalog (Shopify) keeps its own SKUs, so only their uniqueness is checked (in ./content.ts).
 * `priceSource`: "variants" (local catalog) has no price field, so the CMS form shows none, and refuses a
 * stored product price, since the price is the lowest variant price (./content.ts). "stored" (Shopify) keeps
 * the price its catalog sends.
 * `productRef`: the link to a product, which a category's `firstProducts` holds (a `reference()` for local files).
 * `language`: the language of the labels, the help and the messages an editor sees.
 */
export function catalogSchemas({
  imageSrc,
  categoryRef,
  productRef = z.string(),
  sku: skuSettings,
  priceSource = 'stored',
  language = DEFAULT_LANGUAGE,
}: {
  imageSrc: ImageSrc;
  categoryRef: CatalogRef;
  productRef?: CatalogRef;
  sku?: SkuSettings;
  priceSource?: 'stored' | 'variants';
  language?: Language;
}) {
  const t = labeler(language);

  /** A money field: the amount and its currency, labelled as `field` says. */
  const money = (field: FieldText) =>
    t(
      z.object({
        amount: t(
          z
            .number(requiredError(language))
            .nonnegative(message('amountNegative', language)),
          {
            es: ['Monto', 'Monto en la moneda, p. ej. 45 o 12.5.'],
            en: 'Amount in the currency, e.g. 45 or 12.5.',
          },
        ),
        currency: t(z.string().length(3).default('USD'), {
          es: [
            'Moneda',
            'Código ISO 4217 de la moneda, p. ej. USD. Por defecto USD.',
          ],
          en: 'ISO 4217 currency code, e.g. USD. Default USD.',
        }),
      }),
      field,
    );

  const productImage = z.object({
    src: t(imageSrc, {
      es: [
        'Imagen',
        'La imagen: un archivo de src/assets/ (catálogo local) o una URL (Shopify).',
      ],
      en: 'The image: a file under src/assets/ (local catalog) or a URL (Shopify).',
    }),
    alt: t(z.string().default(''), {
      es: [
        'Texto alternativo',
        'Describe la imagen para lectores de pantalla y buscadores.',
      ],
      en: 'Text that describes the image for screen readers and search engines.',
    }),
  });

  /** Stock keeping unit: required, and unique across every product and variant (checked at build, ./content.ts). */
  const anySku = z
    .string(requiredError(language))
    .trim()
    .min(1, { ...requiredError(language), abort: true });
  const patterns = skuSettings && skuPatterns(skuSettings);
  const formatMessage =
    skuSettings &&
    message('skuFormat', language, {
      prefix: skuSettings.prefix,
      number: skuNumberExample(skuSettings),
    });
  const productSku = patterns
    ? anySku.regex(patterns.product, formatMessage)
    : anySku;
  const variantSku = patterns
    ? anySku.regex(patterns.variant, formatMessage)
    : anySku;

  const variant = z.object({
    id: t(z.string(requiredError(language)), {
      es: [
        'ID de la variante',
        'Identificador único de la variante; el carrito lo usa. No lo cambies si ya hay pedidos.',
      ],
      en: 'Unique id of the variant; the cart uses it. Never change it once orders exist.',
    }),
    sku: t(variantSku, {
      es: [
        'SKU de la variante',
        'SKU de la variante: el SKU del producto, con un -SUFIJO opcional (p. ej. BFP-PRO-001-CHOC).',
      ],
      en: "Variant SKU: the product's SKU, optionally with -SUFFIX (e.g. BFP-PRO-001-CHOC).",
    }),
    title: t(
      z.string(requiredError(language)).min(1, requiredError(language)),
      {
        es: [
          'Nombre de la variante',
          'Lo que elige el cliente, p. ej. "M" o "Chocolate". "Default" para un producto con una sola variante.',
        ],
        en: 'What the customer picks, e.g. "M" or "Chocolate". "Default" for a single-variant product.',
      },
    ),
    price: money({
      es: ['Precio de la variante', 'Precio de esta variante.'],
      en: 'Price of this variant.',
    }),
    available: t(z.boolean().default(true), {
      es: [
        'Disponible',
        'Si se puede comprar. Apagado: se muestra tachada. Por defecto, encendido.',
      ],
      en: 'Whether it can be bought. Off: shown crossed out. Default on.',
    }),
  });

  // The English help of each field is its explanation in docs/content-model.md (the master glossary).
  const productFields = z.object({
    id: t(z.string().optional(), {
      es: [
        'ID interno',
        'Identificador interno. Opcional: si falta, se usa el nombre del archivo, que también es la dirección (handle) del producto.',
      ],
      en: 'Internal id. Optional: defaults to the file name, which is also the URL handle.',
    }),
    title: t(
      z.string(requiredError(language)).min(1, requiredError(language)),
      {
        es: ['Nombre', 'Nombre del producto, como se ve en el sitio.'],
        en: 'Product name, as shown on the site.',
      },
    ),
    sku: t(productSku, {
      es: [
        'SKU',
        'SKU del producto: <PREFIJO>-<CÓDIGO DE CATEGORÍA>-<NÚMERO>, p. ej. BFP-PRO-001. Único.',
      ],
      en: 'Product SKU: <PREFIX>-<CATEGORY CODE>-<NUMBER>, e.g. BFP-PRO-001. Unique.',
    }),
    description: t(z.string().optional(), {
      es: [
        'Resumen (buscadores)',
        'Resumen en texto plano para los resultados de búsqueda y la vista previa del enlace. Vacío: se toma del texto de la descripción.',
      ],
      en: 'Plain-text summary for search results and link previews. Empty: taken from the description text.',
    }),
    descriptionHtml: t(z.string().optional(), {
      es: [
        'Descripción HTML (Shopify)',
        'Descripción en HTML, que llena Shopify. Los productos locales usan el texto Markdown bajo los campos.',
      ],
      en: 'Description as HTML, filled by Shopify. Local products use the Markdown text below the fields.',
    }),
    images: t(z.array(productImage).default([]), {
      es: ['Fotos', 'Fotos del producto; la primera es la principal.'],
      en: 'Product photos; the first is the main one.',
    }),
    price: money({
      es: [
        'Precio',
        'Solo Shopify: el precio que envía su catálogo. Un producto local no guarda precio: su precio es el de la variante más barata.',
      ],
      en: 'Shopify only: the price its catalog sends. A local product stores none: its price is the lowest variant price.',
    }).optional(),
    compareAtPrice: money({
      es: [
        'Precio anterior',
        'Precio de antes. Si se indica y es mayor que el precio, el producto se muestra en oferta.',
      ],
      en: 'Former price. Set and higher than the price: the product shows as on sale.',
    }).optional(),
    variants: t(z.array(variant).min(1), {
      es: [
        'Variantes',
        'Lo que el cliente puede elegir (talla, sabor…). Al menos una.',
      ],
      en: 'What the customer chooses from (size, flavor…). At least one.',
    }),
    tags: t(z.array(z.string()).default([]), {
      es: [
        'Etiquetas',
        'Palabras para la búsqueda y los filtros dentro de una categoría, p. ej. "vegano".',
      ],
      en: 'Words for search and filters within a category, e.g. "vegan".',
    }),
    categories: t(z.array(categoryRef).default([]), {
      es: ['Categorías', 'Categorías en las que se lista el producto.'],
      en: 'Categories the product is listed in.',
    }),
    order: t(z.number().optional(), {
      es: [
        'Orden',
        'Posición en las listas: el menor va primero. Lo que está en "Productos primero" de su categoría o en "Combos primero" va antes. Sin número: después de los ordenados, por nombre de archivo.',
      ],
      en: 'Position in listings: lower first. A product in its category\'s "Productos primero" or in "Combos primero" goes before these. Without it, after the ordered products, by file name.',
    }),
    brand: t(z.string().optional(), {
      es: [
        'Marca',
        'Marca que se ve en la tarjeta y en la página del producto, p. ej. "Monverd".',
      ],
      en: 'Brand shown on the card and the product page, e.g. "Monverd".',
    }),
    size: t(z.string().optional(), {
      es: [
        'Contenido',
        'Contenido neto como está en la etiqueta, p. ej. "4 lb" o "120 softgels".',
      ],
      en: 'Net content as printed on the label, e.g. "4 lb" or "120 softgels".',
    }),
    servings: t(z.number().int().positive().optional(), {
      es: ['Porciones', 'Porciones por envase.'],
      en: 'Servings per package.',
    }),
    benefits: t(z.array(z.string()).default([]), {
      es: [
        'Beneficios',
        'Beneficios que se listan en la página del producto, uno por línea.',
      ],
      en: 'Benefits listed on the product page, one per item.',
    }),
    includes: t(z.array(z.string()).default([]), {
      es: ['Incluye (combos)', 'Productos de un combo, en orden.'],
      en: 'Items of a combo, in order.',
    }),
    isCombo: t(z.boolean().default(false), {
      es: [
        'Es combo',
        'Marca un combo: la insignia de combo, la página Combos y "Combos listos".',
      ],
      en: 'Marks a combo: the combo badge, the Combos page and "Combos listos".',
    }),
    promo: t(z.string().optional(), {
      es: [
        'Promoción',
        'Etiqueta de oferta, que se ve en una pastilla naranja, p. ej. "3 x $50.00".',
      ],
      en: 'Offer label shown as an orange pill, e.g. "3 x $50.00".',
    }),
    variantKind: t(z.enum(['flavor', 'option']).default('flavor'), {
      es: [
        'Tipo de variantes',
        'Qué son las variantes: "flavor" (sabores) u "option" (presentaciones y otras opciones).',
      ],
      en: 'What the variants are: "flavor" (sabores) or "option" (presentations and other choices).',
    }),
    reviewNote: t(z.string().optional(), {
      es: [
        'Nota de revisión (interna)',
        'INTERNA: nunca se muestra en el sitio. Una nota para editores, p. ej. una diferencia del catálogo por revisar.',
      ],
      en: 'INTERNAL, never shown on the site. A note for editors, e.g. a catalog discrepancy to check.',
    }),
    catalogPage: t(z.number().int().positive().optional(), {
      es: [
        'Página del catálogo (interna)',
        'INTERNA: nunca se muestra en el sitio. La página del catálogo de origen (PDF) en que está este producto.',
      ],
      en: 'INTERNAL, never shown on the site. The page of the source (PDF) catalog this product is on.',
    }),
  });

  // A stored price in a local file would drift from the variant prices, so it is refused, not ignored.
  // The local schema leaves `price` out of its fields, so the JSON schema a CMS reads has no price input,
  // and it keeps unknown keys so that a stray `price` reaches the check below instead of being dropped.
  // The type stays that of the full schema: the content provider reads `price` from either source.
  const product: typeof productFields =
    priceSource === 'variants'
      ? (productFields
          .omit({ price: true })
          .loose()
          .refine((p) => p.price === undefined, {
            message: message('strayPrice', language),
            path: ['price'],
          }) as unknown as typeof productFields)
      : productFields;

  const category = z.object({
    id: t(z.string().optional(), {
      es: [
        'ID interno',
        'Identificador interno. Opcional: si falta, se usa el nombre del archivo, que también es la dirección (handle) de la categoría.',
      ],
      en: 'Internal id. Optional: defaults to the file name, which is also the URL handle.',
    }),
    title: t(
      z.string(requiredError(language)).min(1, requiredError(language)),
      {
        es: ['Nombre', 'Nombre de la categoría, como se ve en el sitio.'],
        en: 'Category name, as shown on the site.',
      },
    ),
    description: t(z.string().default(''), {
      es: ['Descripción', 'Texto corto bajo el título de la categoría.'],
      en: 'Short text under the category title.',
    }),
    image: t(productImage.optional(), {
      es: ['Imagen', 'Imagen de la categoría en la página de inicio.'],
      en: 'Picture of the category on the home page.',
    }),
    skuCode: t(
      z
        .string()
        .regex(CATEGORY_CODE, message('skuCodeFormat', language))
        .optional(),
      {
        es: [
          'Código para SKU',
          'Código de la categoría en los SKU de los productos: de 2 a 5 letras mayúsculas o números, p. ej. PRO. Sus productos deben usarlo.',
        ],
        en: 'Code of the category in product SKUs (2–5 capitals or digits, e.g. PRO). Its products must use it.',
      },
    ),
    order: t(z.number().optional(), {
      es: ['Orden', 'Posición en las listas: el menor va primero.'],
      en: 'Position in listings: lower first.',
    }),
    firstProducts: t(z.array(productRef).optional(), {
      es: [
        'Productos primero',
        'Productos que van primero en esta categoría, en este orden. Los demás siguen por su número de Orden. Un producto que no es de esta categoría se ignora.',
      ],
      en: 'Products that go first in this category, in this order. The rest follow by their Order number. A product that is not in this category is ignored.',
    }),
    accent: t(
      z
        .enum(['default', 'accent-1', 'accent-2', 'accent-3'])
        .default('default'),
      {
        es: [
          'Color de acento',
          'Color del cuadro de la categoría en la página de inicio: "default" (el de la tienda) o uno de los tres colores de acento del tema: "accent-1", "accent-2" o "accent-3".',
        ],
        en: 'Color of the category tile on the home page: "default" (the store color) or one of the three accent colors of the theme: "accent-1", "accent-2" or "accent-3".',
      },
    ),
    icon: t(z.enum(ICON_NAMES).default('leaf'), {
      es: [
        'Ícono',
        'Ícono del cuadro de la categoría en la página de inicio: dumbbell (pesa), bolt (rayo), flame (llama), curves (curvas), capsule (cápsula), heart (corazón), shield (escudo), smile (sonrisa) o leaf (hoja).',
      ],
      en: 'Icon of the category tile on the home page: dumbbell, bolt, flame, curves, capsule, heart, shield, smile or leaf.',
    }),
  });

  return { product, category };
}
