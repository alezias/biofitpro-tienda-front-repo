/** The `footer` settings group: src/content/settings/footer.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { fieldKit } from '../shared';

export const footerSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, text, menuLink } = fieldKit(language);
  return z.object({
    kind: kind('footer'),
    tagline: text({
      es: ['Lema', 'Línea bajo el logo, en el pie de página.'],
      en: 'Line under the logo in the footer.',
    }),
    whatsappButton: text({
      es: [
        'Botón de WhatsApp',
        'Texto del botón de WhatsApp del pie de página.',
      ],
      en: 'Label of the WhatsApp button in the footer.',
    }),
    shopTitle: text({
      es: ['Título: tienda', 'Título de la columna de la tienda.'],
      en: 'Heading of the shop column.',
    }),
    shopAllLabel: text({
      es: [
        'Enlace: ver toda la tienda',
        'Enlace bajo los de la tienda, en el teléfono, hacia toda la tienda.',
      ],
      en: 'Link under the shop links on the phone, to the whole shop.',
    }),
    helpTitle: text({
      es: ['Título: ayuda', 'Título de la columna de ayuda.'],
      en: 'Heading of the help column.',
    }),
    help: t(z.array(menuLink).default([]), {
      es: [
        'Enlaces de ayuda',
        'Enlaces de la columna de ayuda, en el orden en que se muestran. Un enlace a una pregunta de la página de inicio (/#nombre) va a esa pregunta si se muestra; si no, va a las preguntas. Sin enlaces, la columna no aparece.',
      ],
      en: 'Links of the help column, in the order they show. A link to a home page question (/#name) opens it when it is shown; otherwise it goes to the questions. With no links, the column is not shown.',
    }),
    contactTitle: text({
      es: ['Título: contacto', 'Título de la columna de contacto.'],
      en: 'Heading of the contact column.',
    }),
    whatsappLabel: text({
      es: ['Etiqueta: WhatsApp', 'Texto que va antes del número de WhatsApp.'],
      en: 'Caption before the WhatsApp number.',
    }),
    instagramLabel: text({
      es: [
        'Etiqueta: Instagram',
        'Texto que va antes del usuario de Instagram.',
      ],
      en: 'Caption before the Instagram handle.',
    }),
    tiktokLabel: text({
      es: ['Etiqueta: TikTok', 'Texto que va antes del usuario de TikTok.'],
      en: 'Caption before the TikTok handle.',
    }),
    legalLine: text(
      {
        es: [
          'Línea legal',
          'Línea legal al pie. Conserva {year} (el año) y {store} (el nombre de la tienda): el sitio los rellena.',
        ],
        en: 'Legal line at the bottom. Placeholders: {year}, {store}.',
      },
      [...STORE_TOKENS, 'year'],
    ),
  });
};
