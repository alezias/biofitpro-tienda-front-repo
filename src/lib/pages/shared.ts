/**
 * Shapes that more than one page schema uses: a text field, a link, the search-engine block,
 * and an image. The page modules in ./schemas/ build on them, each for the language its schema is
 * made for (see ../content-text.ts: every field carries its label and help in Spanish and English).
 * The English help of each field is its explanation in docs/content-model.md (the master glossary).
 */
import { z } from 'astro/zod';
import { requiredError } from '../content-messages';
import { type FieldText, type Language, labeler, namer } from '../content-text';
import { checkTokens, STORE_TOKENS, tokenHelp } from '../content-tokens';

/** An image field: the image's path (or Astro's image metadata) in the site, a string in tests. */
type ImageField = z.ZodType<{ src: string } | string>;

/** The text a link shows: the label of every link group, page buttons and the menu lists alike. */
export const LINK_LABEL_TEXT: FieldText = {
  es: [
    'Texto',
    'Lo que se lee dentro del botón o del enlace. Ej.: "Ver productos".',
  ],
  en: 'Text of the link or button.',
};

/** Where a link goes: the address of every link group, page buttons and the menu lists alike. */
export const LINK_HREF_TEXT: FieldText = {
  es: [
    'Enlace',
    'Adónde lleva: una ruta del sitio (/nosotros/) o un enlace completo.',
  ],
  en: 'Where it goes: a path on the site (/nosotros/) or a full URL.',
};

/** Builds an image field. The site passes Astro's `image()`, which turns a file under src/assets/ into metadata. */
export type ImageFactory = () => ImageField;

/** The shapes the page schemas share, labelled in one language. */
export function sharedFields(language: Language) {
  const t = labeler(language);
  const named = namer(language);

  /** A string that refuses every placeholder but the ones given. */
  const string = (tokens: readonly string[] = []) =>
    checkTokens(z.string(requiredError(language)), tokens, language);

  /**
   * A text field with its label and help, and the placeholders the page fills in it. A fallback is the default
   * the schema gives when the file leaves the field out (src/lib/content-defaults.ts).
   */
  const text = (
    field: FieldText,
    tokens: readonly string[] = [],
    fallback?: string,
  ) => {
    const schema = string(tokens);
    return t(
      fallback === undefined ? schema : schema.default(fallback),
      tokenHelp(field, tokens),
    );
  };

  const link = (field: FieldText) =>
    t(
      z.object({
        label: text(LINK_LABEL_TEXT),
        href: text(LINK_HREF_TEXT),
      }),
      field,
    );

  const meta = t(
    z.object({
      title: text(
        {
          es: [
            'Título SEO',
            'Nombre de la página en la pestaña del navegador y en los resultados de búsqueda, por ejemplo "Nosotros". El sitio agrega al final el separador y el nombre de la tienda. Vacío: se usa el título de la página de inicio.',
          ],
          en: 'Page name in the browser tab and search results, e.g. "About". The site adds the separator and the store name. Empty: the home page title.',
        },
        STORE_TOKENS,
      ).optional(),
      description: text(
        {
          es: [
            'Descripción SEO',
            'Texto de los resultados de búsqueda y de la vista previa al compartir el enlace. Vacío: se usa el del sitio. Puedes usar {store} (el nombre de la tienda) y {city} (la ciudad de la tienda) y deben quedar tal cual.',
          ],
          en: 'Search-result and link-preview text. Empty: the site default. Placeholders: {store}, the store name, and {city}, the store city.',
        },
        STORE_TOKENS,
      ).optional(),
    }),
    {
      es: [
        'SEO',
        'Cómo se ve la página en los buscadores y al compartir su enlace.',
      ],
      en: 'Search engines and link previews.',
    },
  );

  /** An image with its alt text; the alt text defaults to empty. */
  const picture = (image: ImageFactory, field: FieldText) =>
    t(
      z.object({
        src: t(image(), {
          es: ['Imagen', 'El archivo de la imagen que se muestra aquí.'],
          en: 'The image file shown here.',
        }),
        alt: t(string().default(''), {
          es: [
            'Texto alternativo',
            'Describe la imagen para quien usa un lector de pantalla.',
          ],
          en: 'Text that describes the image for screen readers.',
        }),
      }),
      field,
    );

  return { t, named, string, text, link, meta, picture };
}

type Described = {
  title?: unknown;
  description?: unknown;
  properties?: Record<string, Described>;
  items?: Described;
  oneOf?: Described[];
  anyOf?: Described[];
  const?: unknown;
};

const isFilled = (value: unknown): boolean =>
  typeof value === 'string' && value.trim() !== '';

/** The value of the field that tells a union branch apart (`kind`, `type`, `template`), if it has one. */
function branchName(branch: Described): string | undefined {
  return Object.values(branch.properties ?? {})
    .map((field) => field.const)
    .find((value): value is string => typeof value === 'string');
}

function missingIn(
  node: Described,
  path: string,
  requireTitle: boolean,
): string[] {
  const branches = (node.oneOf ?? node.anyOf ?? []).flatMap((branch) => {
    const name = branchName(branch);
    return missingIn(
      branch,
      name === undefined ? path : `${path}<${name}>`,
      requireTitle,
    );
  });
  const fields = Object.entries(node.properties ?? {}).flatMap(
    ([key, field]) => {
      const name = path === '' ? key : `${path}.${key}`;
      const own =
        isFilled(field.description) && (!requireTitle || isFilled(field.title))
          ? []
          : [name];
      return [
        ...own,
        ...missingIn(field, name, requireTitle),
        ...(field.items
          ? missingIn(field.items, `${name}[]`, requireTitle)
          : []),
      ];
    },
  );
  return [...branches, ...fields];
}

/**
 * Paths of the fields, at any depth, that have no help text (the description) or, unless `requireTitle`
 * is false, no label (the title). A union is read branch by branch, the branch named by its `kind`, `type`
 * or `template` value: `<store>.city`. Every field needs both for the CMS form and the glossary; the
 * English schema may leave labels out, so a test of it passes `false`.
 */
export function undescribedFields(
  schema: z.ZodType,
  requireTitle = true,
): string[] {
  return missingIn(z.toJSONSchema(schema) as Described, '', requireTitle);
}
