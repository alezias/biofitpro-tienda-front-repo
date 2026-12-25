/** The `about` page (Nosotros): src/content/pages/about.yaml. */
import { z } from 'astro/zod';
import type { IconName } from '../../../components/icons/icon-paths';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { type ImageFactory, sharedFields } from '../shared';

/** The drawings a value card can show: names of the storefront icon set, checked against it by the type. */
export const VALUE_ICONS = [
  'shield',
  'heart',
  'truck',
  'leaf',
] as const satisfies readonly IconName[];

export const aboutSchema = (
  image: ImageFactory,
  language: Language = DEFAULT_LANGUAGE,
) => {
  const { t, string, text, link, meta, picture } = sharedFields(language);
  return z.object({
    meta,
    story: t(
      z.object({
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
        paragraphs: t(z.array(string()).min(1).max(3), {
          es: [
            'Párrafos',
            'De uno a tres párrafos bajo el título. El primero se ve más grande.',
          ],
          en: 'One to three paragraphs under the heading. The first is the larger lead.',
        }),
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
        image: picture(image, {
          es: [
            'Foto (opcional)',
            'Foto junto al texto. Si dejas todo el campo vacío, no se muestra el espacio de la foto.',
          ],
          en: 'Photo beside the text. Leave the whole field out to hide the photo slot.',
        }).optional(),
      }),
      {
        es: [
          'Historia',
          'Parte superior de la página: la historia de la tienda.',
        ],
        en: 'Top of the page: the story of the shop.',
      },
    ),
    valuesEyebrow: text({
      es: [
        'Antetítulo de valores',
        'Línea pequeña sobre el título de los valores.',
      ],
      en: 'Small line above the values heading.',
    }),
    valuesTitle: text({
      es: [
        'Título de valores',
        'Título de los valores. Una frase entre asteriscos simples se muestra con el color de acento.',
      ],
      en: 'Heading of the values. A phrase in single asterisks is shown in the accent color.',
    }),
    values: t(
      z
        .array(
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
        )
        .min(2)
        .max(6),
      {
        es: ['Valores', 'De dos a seis valores, una tarjeta cada uno.'],
        en: 'Two to six values, one card each.',
      },
    ),
    brandsEyebrow: text({
      es: [
        'Antetítulo de marcas',
        'Línea pequeña sobre el título de las marcas.',
      ],
      en: 'Small line above the brands heading.',
    }),
    brandsTitle: text({
      es: [
        'Título de marcas',
        'Título sobre las marcas, que son las del catálogo. Una frase entre asteriscos simples se muestra con el color de acento.',
      ],
      en: 'Heading above the brand chips, which are the catalog brands. A phrase in single asterisks is shown in the accent color.',
    }),
    brandsMoreLabel: text({
      es: [
        'Botón: ver todas las marcas',
        'En el teléfono se muestran las primeras marcas; este botón muestra el resto. Ej.: "Ver todas las marcas".',
      ],
      en: 'On a phone the first brands show; this button shows the rest. E.g. "Ver todas las marcas".',
    }),
    closing: t(
      z.object({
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
        es: [
          'Banda final',
          'La banda antes del pie de página: una pregunta y dos botones.',
        ],
        en: 'The band before the footer: a question and two buttons.',
      },
    ),
  });
};
