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
  heroNeedsPackshots: {
    es: 'La portada de tipo "producto" necesita uno o dos productos: agrégalos en "Productos de portada".',
    en: 'The producto hero needs one or two packshots: add product handles under packshots.',
  },
  productRepeated: {
    es: 'El producto "{product}" ya está en la lista. Cada producto se muestra una sola vez: quítalo o elige otro.',
    en: 'The product "{product}" is already in the list; each product shows once.',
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
