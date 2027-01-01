/**
 * The `info` page document (src/content/pages/info.yaml): the words around every information page, which
 * are the breadcrumb and the two boxes beside the text. The pages themselves are the `info` collection.
 */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { sharedFields } from '../shared';

export const infoPageSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { text } = sharedFields(language);
  return z.object({
    homeLabel: text({
      es: [
        'Inicio (migas)',
        'Primer elemento de la ruta de navegación: la página de inicio. Ej.: "Inicio".',
      ],
      en: 'First item of the breadcrumb: the home page, e.g. "Inicio".',
    }),
    breadcrumbLabel: text(
      {
        es: [
          'Accesible: ruta',
          'Nombre de la ruta de navegación para lectores de pantalla. Ej.: "Ruta de navegación".',
        ],
        en: 'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
      },
      [],
      TEXT_DEFAULTS.pages.info.breadcrumbLabel,
    ),
    askTitle: text({
      es: [
        'Caja de dudas: título',
        'Título de la caja con el botón de WhatsApp, junto al texto. Ej.: "¿Tienes otra duda?".',
      ],
      en: 'Heading of the box with the WhatsApp button, beside the text.',
    }),
    askText: text(
      {
        es: ['Caja de dudas: texto', 'Línea bajo ese título.'],
        en: 'Line under that heading.',
      },
      STORE_TOKENS,
    ),
    askLabel: text({
      es: ['Caja de dudas: botón', 'Texto del botón de WhatsApp.'],
      en: 'Text of the WhatsApp button.',
    }),
    askMessage: text(
      {
        es: [
          'Caja de dudas: mensaje',
          'Mensaje que se escribe en WhatsApp al usar el botón. Puedes usar {store} (el nombre de la tienda).',
        ],
        en: 'Text the WhatsApp chat opens with. Placeholders: {store}, the store name.',
      },
      STORE_TOKENS,
    ),
    moreTitle: text({
      es: [
        'Lista de otras páginas: título',
        'Título de la lista de las otras páginas de información. Sin otra página visible, la lista no sale. Ej.: "Más ayuda".',
      ],
      en: 'Heading of the list of the other information pages. With no other shown page the list is left out.',
    }),
  });
};
