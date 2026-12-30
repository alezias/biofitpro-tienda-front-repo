/**
 * The messages an editor sees when the schema refuses a value: a form field that breaks a rule, or a
 * check across several fields. Each exists in both languages and follows the same switch as the
 * labels (./content-text.ts). A `{name}` in a message is filled in by the check that raises it.
 */
import type { Language } from './content-text';
import { fill } from './text';

export interface Message {
  readonly es: string;
  readonly en: string;
}

export const messages = {
  anchorUsed: {
    es: 'El ancla "{anchor}" ya la usa otra sección. Cada ancla se usa una sola vez: elige otra.',
    en: 'The anchor "{anchor}" is already used by another section; each anchor is used once.',
  },
  anchorFormat: {
    es: 'Usa solo letras minúsculas sin tilde, números y guiones simples.',
    en: 'Use lowercase letters, digits and single hyphens.',
  },
  mainSectionMissing: {
    es: 'Falta la sección "{section}": tiene el título principal de la página. Agrégala, una sola vez.',
    en: 'The "{section}" section is missing: it holds the main title of the page. Add it, once.',
  },
  mainSectionRepeated: {
    es: 'La sección "{section}" ya está en la página: tiene el título principal y va una sola vez. Quita esta.',
    en: 'The "{section}" section is already on the page: it holds the main title and goes once. Remove this one.',
  },
  sectionRepeated: {
    es: 'La sección "{section}" ya está en la página y va una sola vez. Quita esta.',
    en: 'The "{section}" section is already on the page and goes once. Remove this one.',
  },
  heroNeedsPackshots: {
    es: 'La portada de tipo "producto" necesita uno o dos productos: agrégalos en "Productos de portada".',
    en: 'The producto hero needs one or two packshots: add product handles under packshots.',
  },
  productRepeated: {
    es: 'El producto "{product}" ya está en la lista. Cada producto se muestra una sola vez: quítalo o elige otro.',
    en: 'The product "{product}" is already in the list; each product shows once.',
  },
  hiddenProductLink: {
    es: '{file}: el enlace {link} lleva al producto oculto "{title}". Muéstralo o cambia el enlace.',
    en: '{file}: the link {link} goes to the hidden product "{title}". Show it or change the link.',
  },
  hiddenCategoryLink: {
    es: '{file}: el enlace {link} lleva a la categoría oculta "{title}". Muéstrala o cambia el enlace.',
    en: '{file}: the link {link} goes to the hidden category "{title}". Show it or change the link.',
  },
  hiddenCategoryListLink: {
    es: 'El enlace "{label}" ({list}) lleva a la categoría oculta "{title}". Muéstrala o cambia el enlace.',
    en: 'The link "{label}" ({list}) goes to the hidden category "{title}". Show it or change the link.',
  },
  hiddenInfoLink: {
    es: '{file}: el enlace {link} lleva a la página de información oculta "{title}". Muéstrala o cambia el enlace.',
    en: '{file}: the link {link} goes to the hidden information page "{title}". Show it or change the link.',
  },
  hiddenInfoListLink: {
    es: 'El enlace "{label}" ({list}) lleva a la página de información oculta "{title}". Muéstrala o cambia el enlace.',
    en: 'The link "{label}" ({list}) goes to the hidden information page "{title}". Show it or change the link.',
  },
  textLinkNotPage: {
    es: '{file}: el enlace {link} no lleva a ninguna página del sitio. Corrige la dirección o quita el enlace.',
    en: '{file}: the link {link} goes to no page of the site. Fix the address or remove the link.',
  },
  copyLinkNotPage: {
    es: '{file}: el enlace {link} no lleva a ninguna página del sitio: no hay categoría ni producto con esa dirección. Corrige la dirección o quita el enlace.',
    en: '{file}: the link {link} goes to no page of the site: there is no category or product at that address. Fix the address or remove the link.',
  },
  comboLinkNoCombos: {
    es: '{file}: el enlace {link} lleva a los combos, y el catálogo no tiene ninguno. Agrega un combo o quita el enlace.',
    en: '{file}: the link {link} goes to the combos, and the catalog has none. Add a combo or remove the link.',
  },
  strayPrice: {
    es: 'Quita la línea "price": un producto local no tiene precio propio, su precio es el de la variante más barata.',
    en: 'Remove the price line: a local product has no price of its own, its price is the lowest variant price.',
  },
  skuFormat: {
    es: 'Formato de SKU: {prefix}-<CÓDIGO DE CATEGORÍA>-<{number}>; las variantes pueden añadir -<SUFIJO>.',
    en: 'SKU format: {prefix}-<CATEGORY CODE>-<{number}>, variants optionally with -<SUFFIX>',
  },
  skuCodeFormat: {
    es: 'Código para SKU: de 2 a 5 letras mayúsculas o números.',
    en: 'skuCode: 2–5 capital letters or digits',
  },
  tokenUnknown: {
    es: 'El sitio no puede rellenar "{token}" y saldría tal como está escrito. En este campo solo puedes usar: {valid}.',
    en: 'The site cannot fill "{token}", so it would show as typed. This field takes only: {valid}.',
  },
  tokenNotTaken: {
    es: 'Quita o corrige "{token}": este campo no admite datos entre llaves y saldría tal como está escrito.',
    en: 'Remove or fix "{token}": this field takes no values in braces, so it would show as typed.',
  },
  required: {
    es: 'Este campo es obligatorio: escribe un valor.',
    en: 'This field is required: enter a value.',
  },
  bothOrNeither: {
    es: 'Escribe los dos datos del grupo, o deja los dos vacíos: con uno solo no se muestra nada.',
    en: 'Fill in both values of the group, or leave both empty: with only one, nothing is shown.',
  },
  amountNegative: {
    es: 'El monto no puede ser negativo: escribe 0 o más, p. ej. 45 o 12.5.',
    en: 'The amount cannot be negative: enter 0 or more, e.g. 45 or 12.5.',
  },
  phoneFormat: {
    es: 'Usa solo dígitos, con el código de país primero (593…, no 09…), de 8 a 15 dígitos.',
    en: 'Use digits only, country code first (593…, not 09…), 8 to 15 digits.',
  },
  countryFormat: {
    es: 'Usa dos letras mayúsculas, como EC para Ecuador.',
    en: 'Use two capital letters, such as EC for Ecuador.',
  },
  orderPrefixFormat: {
    es: 'Usa de 1 a 6 letras mayúsculas o números, sin guion.',
    en: 'Use 1 to 6 capital letters or digits, with no hyphen.',
  },
  httpsUrlFormat: {
    es: 'Escribe la dirección completa, empezando por https://.',
    en: 'Write the full address, starting with https://.',
  },
  linkFormat: {
    es: 'Escribe una ruta del sitio, que empiece por /, como /nosotros/, o la dirección completa, que empiece por https://.',
    en: 'Write a path of the site, starting with /, such as /nosotros/, or the full address, starting with https://.',
  },
  menuEmpty: {
    es: 'El menú necesita al menos un enlace: escribe uno.',
    en: 'The menu needs at least one link: enter one.',
  },
  menuFull: {
    es: 'El menú admite como máximo {max} enlaces: quita uno para agregar otro.',
    en: 'The menu holds at most {max} links: remove one to add another.',
  },
  menuTooLong: {
    es: 'El menú principal es demasiado largo para la cabecera: acorta un texto o quita un elemento.',
    en: 'The main menu is too long for the header: shorten a text or remove an item.',
  },
  menuList: {
    es: 'menú principal, ajustes del encabezado',
    en: 'main menu, header settings',
  },
  helpList: {
    es: 'columna de ayuda, ajustes del pie de página',
    en: 'help column, footer settings',
  },
  linkNotPage: {
    es: 'El enlace "{label}" ({list}) lleva a "{href}", que no es una página del sitio. Corrige la dirección o quita el enlace.',
    en: 'The link "{label}" ({list}) goes to "{href}", which is not a page of the site. Fix the address or remove the link.',
  },
  verificationTokenFormat: {
    es: 'Pega solo el código, sin espacios, comillas ni los signos < >.',
    en: 'Paste only the code, with no spaces, quotes or angle brackets.',
  },
  serviceIdFormat: {
    es: 'Este ID no tiene el formato correcto: cópialo tal como aparece en el servicio.',
    en: 'This ID is not in the right format: copy it as the service shows it.',
  },
  categoryNeeded: {
    es: 'Elige al menos una categoría.',
    en: 'Pick at least one category.',
  },
  variantTitleNeeded: {
    es: 'Con dos o más variantes, cada una necesita un nombre.',
    en: 'With two or more variants, each one needs a name.',
  },
  variantIdRepeated: {
    es: 'Producto {handle}: las variantes "{first}" y "{second}" quedan con el mismo ID "{id}". Cambia el nombre de una o escribe otro ID.',
    en: 'Product {handle}: variants "{first}" and "{second}" end up with the same id "{id}". Rename one or enter another id.',
  },
  variantIdShared: {
    es: 'Los productos {first} y {second} tienen una variante con el mismo ID "{id}". Cambia el nombre de una variante o escribe otro ID.',
    en: 'Products {first} and {second} have a variant with the same id "{id}". Rename a variant or enter another id.',
  },
  skuRepeated: {
    es: 'El SKU "{sku}" lo usan {first} y {second}.',
    en: 'SKU "{sku}" is used by {first} and {second}.',
  },
  skuOwnerProduct: {
    es: 'el producto {handle}',
    en: 'product {handle}',
  },
  skuOwnerVariant: {
    es: '{handle} (variante {title})',
    en: '{handle} (variant {title})',
  },
  skuNextFree: {
    es: 'Siguiente libre: {sku}.',
    en: 'Next free: {sku}.',
  },
  skuExample: {
    es: 'Por ejemplo {sku}.',
    en: 'For example {sku}.',
  },
  skuShape: {
    es: '{prefix}-<CÓDIGO DE CATEGORÍA>-<{number}>, las variantes pueden añadir -<SUFIJO>',
    en: '{prefix}-<CATEGORY CODE>-<{number}>, variants optionally with -<SUFFIX>',
  },
  skuNotInFormat: {
    es: 'Producto {handle}: el SKU "{sku}" no tiene el formato {format}.',
    en: 'Product {handle}: SKU "{sku}" is not in the format {format}.',
  },
  skuCategoryMismatch: {
    es: 'Producto {handle}: el SKU "{sku}" tiene el código de categoría {code}, pero sus categorías ({categories}) usan {codes}.',
    en: 'Product {handle}: SKU "{sku}" has category code {code}, but its categories ({categories}) use {codes}.',
  },
  skuNoSkuCode: {
    es: 'Producto {handle}: el SKU "{sku}" tiene el código de categoría {code}, pero sus categorías ({categories}) no tienen skuCode.',
    en: 'Product {handle}: SKU "{sku}" has category code {code}, but its categories ({categories}) have no skuCode.',
  },
  skuNoCategory: {
    es: 'Producto {handle}: el SKU "{sku}" tiene el código de categoría {code}, pero el producto no tiene categoría.',
    en: 'Product {handle}: SKU "{sku}" has category code {code}, but it has no category.',
  },
  skuVariantOwner: {
    es: '{handle} (variante {title}): el SKU "{variantSku}" debe ser el SKU del producto, "{sku}", seguido opcionalmente de -<SUFIJO> (p. ej. {example}).',
    en: '{handle} (variant {title}): SKU "{variantSku}" must be the product\'s SKU "{sku}", optionally followed by -<SUFFIX> (e.g. {example}).',
  },
  skuNextTip: {
    es: 'npm run sku:next -- <CÓDIGO> muestra el siguiente SKU libre.',
    en: 'npm run sku:next -- <CODE> prints the next free SKU.',
  },
  unsetStoreValue: {
    es: 'se usa {token} en {fields}, pero "{setting}" está vacío. Quita {token} o escribe el valor.',
    en: '{token} is used in {fields}, but "{setting}" is empty. Remove {token} or enter the value.',
  },
  orWord: {
    es: 'o',
    en: 'or',
  },
} as const satisfies Record<string, Message>;

export type MessageName = keyof typeof messages;

/** A message in one language, with its `{name}` placeholders filled in. */
export function message(
  name: MessageName,
  language: Language,
  values: Record<string, string | number> = {},
): string {
  return fill(messages[name][language], values);
}

/**
 * The Zod option of a required text or number, the one place its message is set: a value that is missing
 * or empty gets the required message, and any other wrong value keeps Zod's own message (undefined here).
 * Pass it to `z.string(...)` or `z.number(...)`, and to a `min(1)` check. Where another check follows the
 * `min(1)`, set `abort` as well, so that an empty value gets this message alone.
 */
export function requiredError(language: Language): {
  error: (issue: { input?: unknown }) => string | undefined;
} {
  return {
    error: ({ input }) =>
      input === undefined || input === ''
        ? message('required', language)
        : undefined,
  };
}
