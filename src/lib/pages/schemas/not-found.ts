/** The `not-found` page (the 404 page): src/content/pages/not-found.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { sharedFields } from '../shared';

export const notFoundSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { text, link, meta } = sharedFields(language);
  return z.object({
    meta,
    title: text({
      es: [
        'Título',
        'Encabezado grande de la página de error, lo primero que se lee.',
      ],
      en: 'Main heading.',
    }),
    text: text({
      es: ['Texto', 'Párrafo bajo el título.'],
      en: 'Paragraph.',
    }),
    ctaPrimary: link({
      es: [
        'Botón principal',
        'Botón principal de la página: lleva a otra página de la tienda.',
      ],
      en: 'Main button.',
    }),
    ctaSecondary: link({
      es: [
        'Botón secundario',
        'Segundo botón de la página: lleva a otra página de la tienda.',
      ],
      en: 'Second button.',
    }),
  });
};
