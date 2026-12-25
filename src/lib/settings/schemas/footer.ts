/** The `footer` settings group: src/content/settings/footer.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { fieldKit } from '../shared';

export const footerSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, text } = fieldKit(language);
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
    help: t(
      z.object({
        faq: text({
          es: [
            'Enlace: preguntas',
            'Texto del enlace a las preguntas (las de la página de inicio).',
          ],
          en: 'Label of the questions link (home page questions).',
        }),
        payment: text({
          es: [
            'Enlace: pagos',
            'Texto del enlace a los pagos (las preguntas de la página de inicio).',
          ],
          en: 'Label of the payment link (home page questions).',
        }),
        shipping: text({
          es: [
            'Enlace: envíos',
            'Texto del enlace a los envíos (las preguntas de la página de inicio).',
          ],
          en: 'Label of the shipping link (home page questions).',
        }),
        about: text({
          es: ['Enlace: nosotros', 'Texto del enlace a Nosotros.'],
          en: 'Label of the about link.',
        }),
      }),
      {
        es: ['Enlaces de ayuda', 'Enlaces de la columna de ayuda.'],
        en: 'Links of the help column.',
      },
    ),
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
