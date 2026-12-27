/** Helpers shared by the settings groups in ./schemas/. */
import { z } from 'astro/zod';
import { requiredError } from '../content-messages';
import { type FieldText, type Language, labeler } from '../content-text';
import { checkTokens, tokenHelp } from '../content-tokens';

/** The helpers every group uses, labelled in one language. */
export function fieldKit(language: Language) {
  const t = labeler(language);

  const kind = <K extends string>(name: K) =>
    t(z.literal(name), {
      es: [
        'Tipo de ajustes',
        'Grupo de ajustes que guarda este archivo. Se fija al crear el archivo; no lo cambies.',
      ],
      en: 'Which settings group this file holds. Set when the file is created; do not change it.',
    });

  /** A string that refuses every placeholder but the ones given. */
  const string = (tokens: readonly string[] = []) =>
    checkTokens(z.string(requiredError(language)), tokens, language);

  /** A required text, with the placeholders the site fills in it. */
  const text = (field: FieldText, tokens: readonly string[] = []) =>
    t(string(tokens).min(1, requiredError(language)), tokenHelp(field, tokens));

  /** Links and the map go into href and iframe src, and the CMS edits them: only https is allowed. */
  const httpsUrl = (field: FieldText) =>
    t(z.url({ protocol: /^https$/ }), field);

  /** A link that may also be left empty, as a cleared form field leaves it: empty means "not set". */
  const optionalHttpsUrl = (field: FieldText) =>
    t(
      z.union([z.literal(''), z.url({ protocol: /^https$/ })]).optional(),
      field,
    );

  /** A count in copy: the text for exactly one, and the text for any other number. */
  const plural = (field: FieldText) =>
    t(
      z.object({
        one: text(
          {
            es: [
              'Uno',
              'Texto para exactamente uno. Conserva {n}: el sitio lo reemplaza por el número.',
            ],
            en: 'Text for exactly one. Placeholder: {n}.',
          },
          ['n'],
        ),
        many: text(
          {
            es: [
              'Varios',
              'Texto para cualquier otro número. Conserva {n}: el sitio lo reemplaza por el número.',
            ],
            en: 'Text for any other number. Placeholder: {n}.',
          },
          ['n'],
        ),
      }),
      field,
    );

  /** A search-engine verification token: one word, with no spaces, quotes or angle brackets. Empty or missing means off. */
  const verificationToken = (field: FieldText) =>
    t(
      z.union([z.literal(''), z.string().regex(/^[^\s"'<>]+$/)]).optional(),
      field,
    );

  /** An optional service ID: left out or empty means the service is off; anything else must match its pattern. */
  const serviceId = (pattern: RegExp, field: FieldText) =>
    t(z.union([z.literal(''), z.string().regex(pattern)]).optional(), field);

  return {
    t,
    kind,
    string,
    text,
    httpsUrl,
    optionalHttpsUrl,
    plural,
    verificationToken,
    serviceId,
  };
}
