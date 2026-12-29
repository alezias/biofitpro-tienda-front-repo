/** The `contacts` page (Contacto): src/content/pages/contacts.yaml. */
import { z } from 'astro/zod';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { sharedFields } from '../shared';

export const contactsSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, text, meta } = sharedFields(language);

  const cardLabel = (title: string) =>
    text({
      es: [
        `${title}: etiqueta`,
        'Etiqueta de la tarjeta, en letras mayúsculas pequeñas.',
      ],
      en: 'Card label, shown in small capitals.',
    });

  const cardHelper = (title: string) =>
    text({
      es: [`${title}: texto`, 'Línea pequeña bajo el dato de la tarjeta.'],
      en: 'Small line under the value.',
    });

  const card = (title: string, field: FieldText) =>
    t(
      z.object({
        label: cardLabel(title),
        helper: cardHelper(title),
      }),
      field,
    );

  return z.object({
    meta,
    eyebrow: text({
      es: ['Etiqueta superior', 'Línea pequeña sobre el título de la página.'],
      en: 'Small label above the heading.',
    }),
    headline: text({
      es: [
        'Título',
        'Título principal. Una frase entre asteriscos simples se muestra con el color de acento.',
      ],
      en: 'Main heading. A phrase in single asterisks is shown in the accent color.',
    }),
    lead: text({
      es: ['Texto', 'Párrafo bajo el título.'],
      en: 'Paragraph under the heading.',
    }),
    cards: t(
      z.object({
        whatsapp: t(
          z.object({
            label: cardLabel('WhatsApp'),
            helper: cardHelper('WhatsApp'),
            prefill: text(
              {
                es: [
                  'WhatsApp: mensaje inicial',
                  'Texto con el que se abre WhatsApp al tocar la tarjeta. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
                ],
                en: 'Text the WhatsApp link opens with. Placeholder: {store}, the store name.',
              },
              STORE_TOKENS,
            ),
          }),
          {
            es: [
              'WhatsApp',
              'Tarjeta de WhatsApp, destacada. El número y el enlace salen de los ajustes.',
            ],
            en: 'WhatsApp card, highlighted. The number and link come from the settings.',
          },
        ),
        phone: card('Teléfono', {
          es: [
            'Teléfono',
            'Tarjeta de teléfono. El número y el enlace de llamada salen de los ajustes.',
          ],
          en: 'Phone card. The number and the tel: link come from the settings.',
        }),
        address: t(
          z.object({
            label: cardLabel('Dirección'),
          }),
          {
            es: [
              'Dirección',
              'Tarjeta de dirección. La dirección y la ciudad salen de los ajustes. Sin dirección en los ajustes, la tarjeta no se muestra.',
            ],
            en: 'Address card. The address and city come from the settings. Without an address in the settings, the card is not shown.',
          },
        ),
        hours: card('Horario', {
          es: [
            'Horario',
            'Tarjeta de horario de atención. El horario sale de los ajustes. Sin horario, la tarjeta no se muestra.',
          ],
          en: 'Opening hours card. The hours come from the settings. Without hours, the card is not shown.',
        }),
        tiktok: card('TikTok', {
          es: [
            'TikTok',
            'Tarjeta de TikTok. El usuario y el enlace salen de los ajustes. Sin cuenta de TikTok, la tarjeta no se muestra.',
          ],
          en: 'TikTok card. The handle and link come from the settings. Without a TikTok account, the card is not shown.',
        }),
        instagram: card('Instagram', {
          es: [
            'Instagram',
            'Tarjeta de Instagram. El usuario y el enlace salen de los ajustes. Sin cuenta de Instagram, la tarjeta no se muestra.',
          ],
          en: 'Instagram card. The handle and link come from the settings. Without an Instagram account, the card is not shown.',
        }),
      }),
      {
        es: [
          'Tarjetas de contacto',
          'Etiquetas y textos de las seis tarjetas de contacto.',
        ],
        en: 'Labels and helper texts of the six contact cards.',
      },
    ),
    form: t(
      z.object({
        title: text({
          es: [
            'Formulario: título',
            'Frase que se ve arriba de los campos del formulario.',
          ],
          en: 'Heading above the form.',
        }),
        nameLabel: text({
          es: [
            'Formulario: nombre',
            'Texto sobre el campo donde la persona escribe su nombre. El nombre es opcional: dilo en el texto, por ejemplo "Nombre (opcional)".',
          ],
          en: 'Name field label. The name is optional: say so in the text, for example "Nombre (opcional)".',
        }),
        namePlaceholder: text({
          es: [
            'Formulario: ejemplo de nombre',
            'Texto de ejemplo dentro del campo de nombre.',
          ],
          en: 'Name field example text.',
        }),
        messageLabel: text({
          es: [
            'Formulario: mensaje',
            'Texto sobre el cuadro donde la persona escribe su mensaje.',
          ],
          en: 'Message field label.',
        }),
        messagePlaceholder: text({
          es: [
            'Formulario: ejemplo de mensaje',
            'Texto de ejemplo dentro del campo de mensaje.',
          ],
          en: 'Message field example text.',
        }),
        submitLabel: text({
          es: [
            'Formulario: botón',
            'Texto del botón que abre WhatsApp con el mensaje.',
          ],
          en: 'Button that opens WhatsApp with the message.',
        }),
        note: text({
          es: ['Formulario: nota', 'Nota bajo el botón.'],
          en: 'Note under the button.',
        }),
        errors: t(
          z.object({
            message: text({
              es: [
                'Error de mensaje',
                'Se muestra cuando el mensaje está vacío.',
              ],
              en: 'Shown when the message is empty.',
            }),
          }),
          {
            es: [
              'Formulario: errores',
              'Aviso del campo obligatorio que queda vacío: el mensaje.',
            ],
            en: 'Message for the required field left empty: the message.',
          },
        ),
      }),
      {
        es: [
          'Formulario de contacto',
          'Los campos (nombre opcional y mensaje), su aviso de error y el botón que abre WhatsApp.',
        ],
        en: 'Contact form.',
      },
    ),
    map: t(
      z.object({
        title: text({
          es: [
            'Mapa: título',
            'Título del marco del mapa, que leen los lectores de pantalla.',
          ],
          en: 'Title of the map frame, read by screen readers.',
        }),
        fallback: text(
          {
            es: [
              'Mapa: texto de espera',
              'Texto del recuadro tras el mapa, que se ve mientras carga o si está bloqueado. Puedes usar {city} (la ciudad de la tienda) y debe quedar tal cual.',
            ],
            en: 'Text on the placeholder behind the map, shown while it loads or if it is blocked. Placeholder: {city}, the store city.',
          },
          STORE_TOKENS,
        ),
        directions: text({
          es: [
            'Mapa: botón de cómo llegar',
            'Texto del botón bajo el mapa que abre la dirección en Google Maps, en una pestaña nueva. Ej.: "Cómo llegar".',
          ],
          en: 'Label of the button under the map that opens the address in Google Maps in a new tab.',
        }),
      }),
      {
        es: [
          'Mapa',
          'El nombre del mapa para lectores de pantalla, el texto de espera y el botón de cómo llegar. Sin ubicación ni enlace del mapa en los ajustes, la sección entera no se muestra.',
        ],
        en: 'Map of the store.',
      },
    ),
  });
};
