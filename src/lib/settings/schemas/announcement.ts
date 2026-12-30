/** The `announcement` settings group: src/content/settings/announcement.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS, tokenHelp } from '../../content-tokens';
import { fieldKit } from '../shared';

export const announcementSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, string, text } = fieldKit(language);
  return z.object({
    kind: kind('announcement'),
    text: text(
      {
        es: [
          'Anuncio',
          'Texto de la barra sobre el encabezado. *palabra* se pinta con el color de acento. Conserva {threshold}: el sitio lo reemplaza por el mínimo de envío gratis.',
        ],
        en: 'Text of the bar above the header. *word* is drawn in the accent color. Placeholder: {threshold}.',
      },
      STORE_TOKENS,
    ),
    phoneText: t(
      string(STORE_TOKENS).optional(),
      tokenHelp(
        {
          es: [
            'Anuncio en el teléfono',
            'Texto más corto de la barra en teléfonos, donde debe caber en una línea. *palabra* se pinta con el color de acento. Conserva {threshold}. Puede quedar vacío: los teléfonos muestran el texto de arriba.',
          ],
          en: 'Shorter text of the bar on phones, where it must fit one line. *word* is drawn in the accent color. Placeholder: {threshold}. May be empty: phones then show the text above.',
        },
        STORE_TOKENS,
      ),
    ),
    show: t(z.boolean().default(true), {
      es: [
        'Mostrar barra',
        'Muestra la barra sobre el encabezado. Encendida por defecto: si falta en el archivo, se muestra. Apagada: no se dibuja la barra y la página empieza en el encabezado.',
      ],
      en: 'Shows the bar above the header. On by default: a missing value also shows it. Off: no bar is drawn and the page starts at the header.',
    }),
  });
};
