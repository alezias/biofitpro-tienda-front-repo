/** Helpers shared by the settings groups in ./schemas/. */
import { z } from 'astro/zod';
import { message, requiredError } from '../content-messages';
import { type FieldText, type Language, labeler, namer } from '../content-text';
import { checkTokens, tokenHelp } from '../content-tokens';
import { LINK_HREF_TEXT, LINK_LABEL_TEXT } from '../pages/shared';
import { isSiteAddress } from '../site/address';

/**
 * A text that may also be empty, as a cleared form field leaves it: "" passes, and any other value must pass
 * `check` and keeps the message `check` gives. It is one string in the schema, not a union with "": a union
 * makes the CMS show the field as a raw JSON box. The check runs twice: the refinement refuses a value it
 * rejects, and the overwrite gives back the value the check returns, as z.url trims a URL it accepts.
 */
export function emptyOr<S extends z.ZodType<string>>(check: S) {
  const parse = (value: string) => check.safeParse(value);
  return z
    .string()
    .superRefine((value, ctx) => {
      if (value === '') return;
      for (const issue of parse(value).error?.issues ?? []) {
        ctx.addIssue({ code: 'custom', message: issue.message, input: value });
      }
    })
    .overwrite((value) => parse(value).data ?? value);
}

/** What a cleared form field leaves behind: "" or a group with nothing in it. Anything else is returned as it is. */
export function cleared(value: unknown): unknown {
  const emptyGroup =
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0;
  return value === '' || emptyGroup ? undefined : value;
}

/**
 * A number that may be left unset: a missing key, "" or an empty group. 0 is a value, not "unset". A
 * preprocess, not a union with "", so the CMS keeps a plain number field.
 */
export function optionalNumber(check: z.ZodNumber) {
  return z.preprocess(cleared, check.optional());
}

/** The helpers every group uses, labelled in one language. */
export function fieldKit(language: Language) {
  const t = labeler(language);
  const named = namer(language);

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

  /**
   * A required text, with the placeholders the site fills in it. A fallback is the default the schema gives
   * when the file leaves the text out (src/lib/content-defaults.ts).
   */
  const text = (
    field: FieldText,
    tokens: readonly string[] = [],
    fallback?: string,
  ) => {
    const schema = string(tokens).min(1, requiredError(language));
    return t(
      fallback === undefined ? schema : schema.default(fallback),
      tokenHelp(field, tokens),
    );
  };

  /** Links and the map go into href and iframe src, and the CMS edits them: only https is allowed. */
  const httpsUrl = (field: FieldText) =>
    t(
      z.url({
        protocol: /^https$/,
        error: message('httpsUrlFormat', language),
      }),
      field,
    );

  /** A link that may also be left empty, as a cleared form field leaves it: empty means "not set". */
  const optionalHttpsUrl = (field: FieldText) =>
    t(
      emptyOr(
        z.url({
          protocol: /^https$/,
          error: message('httpsUrlFormat', language),
        }),
      ).optional(),
      field,
    );

  /** An address of a link: a path of the site or a full https:// address, and nothing else. */
  const siteAddress = (field: FieldText) =>
    t(
      string()
        .min(1, { ...requiredError(language), abort: true })
        .refine(isSiteAddress, { error: message('linkFormat', language) }),
      field,
    );

  /** One link of a list: its text and its address, the same link group the page buttons use. */
  const menuLink = named(
    z.object({
      label: text(LINK_LABEL_TEXT),
      href: siteAddress(LINK_HREF_TEXT),
    }),
    { es: 'Enlace', en: 'Link' },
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
      emptyOr(
        z
          .string()
          .regex(/^[^\s"'<>]+$/, message('verificationTokenFormat', language)),
      ).optional(),
      field,
    );

  /** An optional service ID: left out or empty means the service is off; anything else must match its pattern. */
  const serviceId = (pattern: RegExp, field: FieldText) =>
    t(
      emptyOr(
        z.string().regex(pattern, message('serviceIdFormat', language)),
      ).optional(),
      field,
    );

  return {
    t,
    named,
    kind,
    string,
    text,
    httpsUrl,
    optionalHttpsUrl,
    siteAddress,
    menuLink,
    plural,
    verificationToken,
    serviceId,
  };
}
