/**
 * The `about` page (Nosotros): src/content/pages/about.yaml, a list of sections shown in list order. It takes
 * its own types (story, values, brands, closing) and the shared ones (./sections.ts). The story holds the
 * page's main title, so it is in the list exactly once and is always shown.
 */
import { z } from 'astro/zod';
import type { IconName } from '../../../components/icons/icon-paths';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { routes } from '../../routes';
import { cleared } from '../../settings/shared';
import { type ImageFactory, sharedFields } from '../shared';
import {
  type CatalogRefs,
  type MainSection,
  otherPageHelp,
  sectionKit,
  sectionRules,
  TYPED_REFS,
} from './sections';

/** The drawings a value card can show: names of the storefront icon set, checked against it by the type. */
export const VALUE_ICONS = [
  'shield',
  'heart',
  'truck',
  'leaf',
] as const satisfies readonly IconName[];

const STORY: MainSection<'story'> = {
  type: 'story',
  name: { es: 'Historia', en: 'Story' },
};

export const aboutSchema = (
  image: ImageFactory,
  language: Language = DEFAULT_LANGUAGE,
  refs: CatalogRefs = TYPED_REFS,
) => {
  const { t, named, string, text, link, meta, picture } =
    sharedFields(language);
  const { headingShape, section, mainSection, shared } = sectionKit(
    image,
    language,
    refs,
    otherPageHelp(routes.about()),
  );

  const story = mainSection(
    STORY,
    {
      eyebrow: text({
        es: ['Antetítulo', 'Línea pequeña sobre el título.'],
        en: 'Small line above the heading.',
      }),
      headline: text({
        es: [
          'Título',
          'Título principal. Una frase entre asteriscos simples se muestra con el color de acento.',
        ],
        en: 'Main heading. A phrase in single asterisks is shown in the accent color.',
      }),
      paragraphs: t(
        z
          .array(named(string(), { es: 'Párrafo', en: 'Paragraph' }))
          .min(1)
          .max(3),
        {
          es: [
            'Párrafos',
            'De uno a tres párrafos bajo el título. El primero se ve más grande.',
          ],
          en: 'One to three paragraphs under the heading. The first is the larger lead.',
        },
      ),
      buttons: t(
        z
          .array(
            link({
              es: ['Botón', 'Texto y destino de un botón de la historia.'],
              en: 'A link or button.',
            }),
          )
          .min(1)
          .max(2),
        {
          es: ['Botones', 'Uno o dos botones: el primero es el principal.'],
          en: 'One or two buttons: the first is the main one.',
        },
      ),
      // A removed photo can be saved as an empty group, which means no photo.
      image: t(
        z
          .preprocess(
            cleared,
            picture(image, {
              es: [
                'Foto (opcional)',
                'Foto junto al texto. Si dejas todo el campo vacío, no se muestra el espacio de la foto.',
              ],
              en: 'Photo beside the text. Leave the whole field out to hide the photo slot.',
            }).optional(),
          )
          .optional(),
        {
          es: [
            'Foto (opcional)',
            'Foto junto al texto. Si dejas todo el campo vacío, no se muestra el espacio de la foto.',
          ],
          en: 'Photo beside the text. Leave the whole field out to hide the photo slot.',
        },
      ),
    },
    {
      es: [
        'Historia',
        'La historia de la tienda, con el título principal de la página. Va una sola vez.',
      ],
      en: 'The story of the shop, with the main title of the page. It goes once.',
    },
  );

  const values = t(
    section('values')
      .extend(headingShape)
      .extend({
        items: t(
          z
            .array(
              named(
                z.object({
                  icon: t(z.enum(VALUE_ICONS), {
                    es: [
                      'Ícono',
                      'El dibujo de la tarjeta: shield (escudo), heart (corazón), truck (camión) o leaf (hoja).',
                    ],
                    en: 'The drawing on the card.',
                  }),
                  title: text({
                    es: [
                      'Nombre',
                      'Título corto de la tarjeta de valor. Ej.: "Entrega".',
                    ],
                    en: 'Name of the value.',
                  }),
                  text: text({
                    es: ['Texto', 'Una o dos frases sobre el valor.'],
                    en: 'One or two sentences about the value.',
                  }),
                }),
                { es: 'Valor', en: 'Value' },
              ),
            )
            .min(2)
            .max(6),
          {
            es: ['Valores', 'De dos a seis valores, una tarjeta cada uno.'],
            en: 'Two to six values, one card each.',
          },
        ),
      }),
    {
      es: ['Valores', 'Lo que le importa a la tienda, en tarjetas.'],
      en: 'What the shop cares about, in cards.',
    },
  );

  const brands = t(
    section('brands')
      .extend(headingShape)
      .extend({
        moreLabel: text({
          es: [
            'Botón: ver todas las marcas',
            'En el teléfono se muestran las primeras marcas; este botón muestra el resto. Ej.: "Ver todas las marcas".',
          ],
          en: 'On a phone the first brands show; this button shows the rest. E.g. "Ver todas las marcas".',
        }),
      }),
    {
      es: [
        'Marcas',
        'Las marcas del catálogo. Sin ninguna marca, la sección no se muestra.',
      ],
      en: 'The brands of the catalog. With no brand, the section is not shown.',
    },
  );

  const closing = t(
    section('closing').extend({
      title: text({
        es: [
          'Pregunta',
          'Texto grande de la banda final, antes del pie de página. Ej.: "¿Listo para pedir?".',
        ],
        en: 'Large text of the closing band, before the footer. E.g. "Ready to order?".',
      }),
      shop: link({
        es: [
          'Botón: tienda',
          'Botón de la banda final que lleva a la tienda. Ej.: "Ver productos".',
        ],
        en: 'Button of the closing band that goes to the shop. E.g. "Ver productos".',
      }),
      whatsappLabel: text({
        es: [
          'Botón de WhatsApp',
          'Texto del botón de la banda final que abre WhatsApp con el saludo de la tienda. Ej.: "Escríbenos por WhatsApp".',
        ],
        en: 'Text of the closing band button that opens WhatsApp with the store greeting. E.g. "Escríbenos por WhatsApp".',
      }),
    }),
    {
      es: ['Banda final', 'Una banda con una pregunta y dos botones.'],
      en: 'A band with a question and two buttons.',
    },
  );

  return z.object({
    meta,
    sections: t(
      z
        .array(
          z.discriminatedUnion('type', [
            story,
            values,
            brands,
            closing,
            ...shared,
          ]),
        )
        .superRefine(sectionRules(language, STORY)),
      {
        es: [
          'Secciones',
          'Las secciones de la página, en el orden en que se muestran. Cada una tiene sus propios textos: editar aquí las preguntas, los pasos u otra sección no cambia los de Inicio.',
        ],
        en: 'The sections of the page, in page order. Each holds its own words: editing the questions, the steps or another section here does not change the home page.',
      },
    ),
  });
};
