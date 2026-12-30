/**
 * Schema of the `info` collection: the frontmatter of one information page, one Markdown file per page in
 * src/content/info/ (see src/content.config.ts). The text of the page is the body of the file, so it has no
 * field here: the help of the other texts says what the body does not take.
 */
import { z } from 'astro/zod';
import { requiredError } from '../content-messages';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../content-text';
import { STORE_TOKENS, tokenHelp } from '../content-tokens';
import { sharedFields } from '../pages/shared';

export const infoSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, string, text } = sharedFields(language);

  /** A text that must be written: an empty one would leave the page without it. */
  const needed = (field: FieldText) =>
    t(
      string(STORE_TOKENS).min(1, { ...requiredError(language), abort: true }),
      tokenHelp(field, STORE_TOKENS),
    );

  return z.object({
    title: needed({
      es: [
        'Título',
        'Título de la página. Las palabras entre asteriscos se destacan, p. ej. "Envíos y *entregas*". Puedes usar {store} (el nombre de la tienda); en el texto de la página no funciona: saldría tal como está escrito.',
      ],
      en: 'Heading of the page. Words between asterisks are emphasized, e.g. "Envíos y *entregas*". {store}, the store name, works here but not in the text of the page, where it would show as typed.',
    }),
    summary: needed({
      es: [
        'Resumen',
        'Línea bajo el título; también es la descripción en los buscadores si SEO está vacío. Puedes usar {store} (el nombre de la tienda); en el texto de la página no funciona: saldría tal como está escrito.',
      ],
      en: 'Line under the heading; also the search-result text when SEO is empty. {store}, the store name, works here but not in the text of the page, where it would show as typed.',
    }),
    // A CMS shows a top-level boolean with this name as its "show on the site" switch.
    draft: t(z.boolean().default(false), {
      es: [
        'Oculto',
        'Una página oculta no sale en el sitio: no tiene dirección ni aparece en el mapa del sitio o en "Más ayuda" (solo la vista previa de la CMS la muestra). Mostrarla no la agrega al pie de página: para eso, agrega el enlace a la columna de ayuda en los ajustes del pie de página. Un enlace que lleve a una página oculta impide publicar.',
      ],
      en: 'A hidden page is not on the site: it has no address and is not in the sitemap or in "More help" (only the CMS preview shows it). Showing it does not add it to the footer: add the link to the help list in the footer settings. A link to a hidden page stops the publish.',
    }),
    order: t(z.number().optional(), {
      es: [
        'Orden',
        'Posición en "Más ayuda": el menor va primero. Una página sin número va primero; varias sin número, por nombre de archivo.',
      ],
      en: 'Position in "More help": lower first. A page with no number shows first; several without one, by file name.',
    }),
    meta: t(
      z
        .object({
          title: text(
            {
              es: [
                'Título SEO',
                'Nombre de la página en la pestaña del navegador y en los resultados de búsqueda. El sitio agrega al final el separador y el nombre de la tienda. Vacío: se usa el título de la página.',
              ],
              en: 'Page name in the browser tab and search results. The site adds the separator and the store name. Empty: the page title.',
            },
            STORE_TOKENS,
          ).optional(),
          description: text(
            {
              es: [
                'Descripción SEO',
                'Texto de los resultados de búsqueda y de la vista previa al compartir el enlace. Vacío: se usa el resumen. Puedes usar {store} (el nombre de la tienda).',
              ],
              en: 'Search-result and link-preview text. Empty: the summary. Placeholders: {store}, the store name.',
            },
            STORE_TOKENS,
          ).optional(),
        })
        .default({}),
      {
        es: [
          'SEO',
          'Cómo se ve la página en los buscadores y al compartir su enlace. Vacío: se usan el título y el resumen.',
        ],
        en: 'Search engines and link previews. Empty: the title and the summary.',
      },
    ),
  });
};
