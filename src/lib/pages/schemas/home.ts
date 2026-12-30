/**
 * Copy of the home page (src/content/pages/home.yaml): a list of sections, shown in list order.
 * Each section names its kind in `type`; the list may reorder, hide or repeat them.
 * The `pages` union in ../schema.ts adds the `template` field.
 *
 * Headings take words between *asterisks* to mark them for emphasis.
 * The English help of each field is its explanation in docs/content-model.md (the master glossary).
 */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { type ImageFactory, sharedFields } from '../shared';
import {
  type CatalogRefs,
  type PageHelp,
  sectionKit,
  sectionRules,
  TYPED_REFS,
} from './sections';

/** The footer and the help links point at the home page's anchors, so its help says so. */
const HOME_HELP: PageHelp = {
  hidden: {
    es: [
      'Oculta',
      'Oculta la sección sin borrar su texto. El pie de página y los enlaces de ayuda van al ancla "preguntas": si ocultas la sección que la tiene, esos enlaces quedan sin destino.',
    ],
    en: 'Hide the section without deleting its copy. The footer and help links go to the anchor "preguntas": hiding the section that has it leaves them pointing at nothing.',
  },
  anchor: {
    es: [
      'Ancla',
      'Nombre de la sección en un enlace (/#nombre): letras minúsculas, números y guiones. Cada ancla se usa una sola vez en la página. El pie de página y los enlaces de ayuda van a "preguntas": déjala en la sección de preguntas.',
    ],
    en: 'Name of the section in a link (/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. The footer and help links go to "preguntas", so keep it on the questions section.',
  },
  questionAnchor: {
    es: [
      'Ancla',
      'Nombre de la pregunta en un enlace (/#nombre): letras minúsculas, números y guiones. Cada ancla se usa una sola vez en la página. Puede quedar vacía: la pregunta se muestra igual, sin enlace. Los enlaces del pie de página a esta pregunta usan ese nombre (/#nombre); si la pregunta no se muestra, el enlace va a las preguntas.',
    ],
    en: 'Name of the question in a link (/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. It can stay empty: the question shows without a link. A footer or menu link to this question uses that name (/#name); when the question is not shown, the link goes to the questions.',
  },
};

export function homeSchema(
  image: ImageFactory,
  language: Language = DEFAULT_LANGUAGE,
  refs: CatalogRefs = TYPED_REFS,
) {
  const { t, text, link, meta, picture } = sharedFields(language);
  const photo = picture.bind(null, image);
  const { section, shared } = sectionKit(image, language, refs, HOME_HELP);

  const hero = t(
    section('hero').extend({
      variant: t(z.enum(['lifestyle', 'producto']).default('lifestyle'), {
        es: [
          'Variante de portada',
          'Tipo de portada: lifestyle (foto a todo el ancho tras el texto) o producto (productos junto al texto, con una tarjeta de producto). Cada variante muestra solo los campos que usa.',
        ],
        en: 'Hero variant: lifestyle (full-width photo behind the copy) or producto (packshots beside the copy, with a product card). Each variant shows only the fields it needs.',
      }),
      eyebrow: text({
        es: ['Antetítulo', 'Línea pequeña sobre el título principal.'],
        en: 'Small line above the headline.',
      }),
      headline: text({
        es: [
          'Título',
          'Título principal. Las palabras entre *asteriscos* se resaltan.',
        ],
        en: 'Main heading. Words between *asterisks* are emphasized.',
      }),
      lead: text({
        es: ['Texto', 'Párrafo bajo el título principal.'],
        en: 'Paragraph under the headline.',
      }),
      primaryButton: link({
        es: [
          'Botón principal',
          'Texto y destino del botón principal de la portada. El botón de WhatsApp se configura aparte.',
        ],
        en: 'Main button.',
      }),
      whatsappButtonLabel: text({
        es: [
          'Botón de WhatsApp',
          'Texto del botón que abre WhatsApp. El número sale de los ajustes.',
        ],
        en: 'Text of the button that opens WhatsApp. The number comes from the settings.',
      }),
      whatsappButtonShortLabel: text({
        es: [
          'Botón de WhatsApp en el teléfono',
          'Texto corto del botón de WhatsApp en el teléfono, p. ej. "Consultar". Vacío: el teléfono muestra el texto completo. El texto completo sigue siendo el nombre del botón para lectores de pantalla.',
        ],
        en: 'Short text of the WhatsApp button on a phone, e.g. "Consultar". Empty: the phone shows the full text. The full text stays the name of the button for screen readers.',
      }).optional(),
      chips: t(
        z
          .array(
            text(
              {
                es: [
                  'Etiqueta',
                  'Una insignia pequeña bajo los botones. Puedes usar {threshold}, {surcharge} y {store}: el sitio los rellena.',
                ],
                en: 'One small badge under the buttons. You can use {threshold}, {surcharge} and {store}: the site fills them in.',
              },
              STORE_TOKENS,
            ),
          )
          .min(1)
          .max(3),
        {
          es: [
            'Etiquetas',
            'De una a tres insignias pequeñas bajo los botones, p. ej. el aviso de envío gratis. La primera lleva un camión; las demás, un visto. Se ven en tableta y computadora; en el teléfono no.',
          ],
          en: 'One to three small badges under the buttons, e.g. the free-shipping note. The first gets a truck, the others a check. They show on tablets and computers, not on a phone.',
        },
      ),
      // A cleared field saved as empty text means no card; a reference to "" would name no entry.
      featuredProduct: t(
        z
          .preprocess(
            (value) => (value === '' ? undefined : value),
            refs.product.optional(),
          )
          .optional(),
        {
          es: [
            'Producto de la tarjeta',
            'Producto cuya tarjeta va sobre la imagen. Vacío: sin tarjeta.',
          ],
          en: 'The product whose card sits on the picture. Empty: no card.',
        },
      ),
      packshots: t(
        z
          .array(
            t(refs.product, {
              es: [
                'Producto',
                'Un producto. El primero es el grande; el segundo se superpone.',
              ],
              en: 'One packshot. The first is the large one; the second overlaps it.',
            }),
          )
          .min(1)
          .max(2)
          .optional(),
        {
          es: [
            'Productos de portada',
            'Productos de la portada de tipo producto: uno o dos, en orden. Esa variante los exige; la variante lifestyle no los muestra.',
          ],
          en: 'Packshots of the producto variant: one or two products, in order. Required by that variant; the lifestyle variant does not show them.',
        },
      ),
      image: photo({
        es: [
          'Imagen de portada',
          'Imagen grande junto al título (variante lifestyle).',
        ],
        en: 'Large picture beside the headline (lifestyle variant).',
      }).optional(),
    }),
    {
      es: ['Portada', 'Banner superior de la página de inicio.'],
      en: 'Top banner of the home page.',
    },
  );

  return t(
    z.object({
      meta,
      sections: t(
        z
          .array(z.discriminatedUnion('type', [hero, ...shared]))
          .superRefine(sectionRules(language)),
        {
          es: [
            'Secciones',
            'Las secciones de la página, en el orden en que se muestran.',
          ],
          en: 'The sections of the page, in page order.',
        },
      ),
    }),
    {
      es: [
        'Página de inicio',
        'Todo el contenido de la página de inicio: su SEO y la lista de secciones.',
      ],
      en: 'Copy of the home page.',
    },
  );
}
