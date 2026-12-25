/**
 * The check for the `{name}` placeholders in an editable text. Each field names the placeholders the
 * code fills for it (none, unless it says). Anything else in braces, and a brace on its own, would be
 * printed on the page as typed, so the schema refuses it before it can be published.
 */
import type { z } from 'astro/zod';
import { message } from './content-messages';
import type { FieldText, Language } from './content-text';
import { STORE_PLACEHOLDERS } from './placeholders';

/** What the texts filled by fillStore() accept. */
export const STORE_TOKENS: readonly string[] = Object.keys(STORE_PLACEHOLDERS);

/** A pair of braces with what is between them, or a brace on its own with the word it cuts off. */
const BRACES = /\{[^{}]*\}|\{\w*|\w*\}/g;

/** The pieces of `text` in braces that nothing fills, each once, in order. */
export function wrongTokens(
  text: string,
  allowed: readonly string[],
): string[] {
  const valid = new Set(allowed.map((name) => `{${name}}`));
  const found = [...text.matchAll(BRACES)].map(([piece]) => piece);
  return [...new Set(found.filter((piece) => !valid.has(piece)))];
}

/** Adds the check to a text schema: one message for each wrong piece, in the editor's language. */
export function checkTokens(
  schema: z.ZodString,
  allowed: readonly string[],
  language: Language,
): z.ZodString {
  const valid = allowed.map((name) => `{${name}}`).join(', ');
  return schema.superRefine((value, ctx) => {
    for (const token of wrongTokens(value, allowed)) {
      ctx.addIssue({
        code: 'custom',
        message: message(
          allowed.length === 0 ? 'tokenNotTaken' : 'tokenUnknown',
          language,
          { token, valid },
        ),
      });
    }
  });
}

/** Where the values behind these two placeholders are edited, under the names the CMS shows. */
const EDITED_AT = [
  {
    token: 'threshold',
    es: 'El monto de {threshold} se cambia en "Envío gratis desde", en los ajustes de la tienda.',
    en: 'The {threshold} amount is edited in "Free shipping threshold", in the store settings.',
  },
  {
    token: 'surcharge',
    es: 'El número de {surcharge} se cambia en "Recargo con tarjeta (%)", en los ajustes de la tienda.',
    en: 'The {surcharge} number is edited in "Card surcharge pct", in the store settings.',
  },
] as const;

/** One sentence for a help that names both, in place of the two. */
const BOTH_EDITED_AT = {
  es: '{threshold} y {surcharge} se cambian en los ajustes de la tienda ("Envío gratis desde" y "Recargo con tarjeta (%)").',
  en: '{threshold} and {surcharge} are edited in the store settings ("Free shipping threshold" and "Card surcharge pct").',
} as const;

/**
 * The field's help, plus where to edit the values of the placeholders it takes and speaks of. A field
 * that accepts a value its help never names gets nothing added about it.
 */
export function tokenHelp(
  field: FieldText,
  allowed: readonly string[],
): FieldText {
  const extend = (help: string, language: Language): string => {
    const [first, second] = EDITED_AT.filter(
      ({ token }) => allowed.includes(token) && help.includes(`{${token}}`),
    );
    if (!first) return help;
    return `${help} ${second ? BOTH_EDITED_AT[language] : first[language]}`;
  };
  const [title, help] = field.es;
  return {
    es: [title, extend(help, 'es')],
    en:
      typeof field.en === 'string'
        ? extend(field.en, 'en')
        : [field.en[0], extend(field.en[1], 'en')],
  };
}
