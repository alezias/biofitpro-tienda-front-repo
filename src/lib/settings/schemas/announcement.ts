/** The `announcement` settings group: src/content/settings/announcement.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { fieldKit } from '../shared';

export const announcementSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, text } = fieldKit(language);
  return z.object({
    kind: kind('announcement'),
    text: text({
      es: [
        'Anuncio',
        'Texto de la barra sobre el encabezado. *palabra* se pinta con el color de acento. Conserva {threshold}: el sitio lo reemplaza por el mínimo de envío gratis.',
      ],
      en: 'Text of the bar above the header. *word* is drawn in the accent color. Placeholder: {threshold}.',
    }),
    phoneText: t(z.string().optional(), {
      es: [
        'Anuncio en el teléfono',
        'Texto más corto de la barra en teléfonos, donde debe caber en una línea. *palabra* se pinta con el color de acento. Conserva {threshold}. Puede quedar vacío: los teléfonos muestran el texto de arriba.',
      ],
      en: 'Shorter text of the bar on phones, where it must fit one line. *word* is drawn in the accent color. Placeholder: {threshold}. May be empty: phones then show the text above.',
    }),
  });
};
