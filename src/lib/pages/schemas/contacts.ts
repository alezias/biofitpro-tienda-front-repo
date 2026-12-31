/**
 * The `contacts` page (Contacto): src/content/pages/contacts.yaml, a list of sections shown in list order. It takes
 * its own types (heading, contact, map) and the shared ones (./sections.ts). The heading holds the page's main
 * title, so it is in the list exactly once and is always shown. The map has a fixed anchor, `mapa`: the footer's
 * and the address card's links go to it only while the map is shown.
 */
import { z } from 'astro/zod';
import { message } from '../../content-messages';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { CONTACT_MAP_ANCHOR, routes } from '../../routes';
import { type ImageFactory, sharedFields } from '../shared';
import {
  type CatalogRefs,
  type MainSection,
  otherPageHelp,
  sectionKit,
  sectionRules,
  TYPED_REFS,
} from './sections';

const HEADING: MainSection<'heading'> = {
  type: 'heading',
  name: { es: 'Encabezado', en: 'Heading' },
};

/** The names the repeat message gives the sections that go once. */
const ONCE_NAMES = {
  contact: { es: 'Contacto', en: 'Contact' },
  map: { es: 'Mapa', en: 'Map' },
} as const;

export const contactsSchema = (
  image: ImageFactory,
  language: Language = DEFAULT_LANGUAGE,
  refs: CatalogRefs = TYPED_REFS,
) => {
  const { t, text, meta } = sharedFields(language);
  const { section, mainSection, shared } = sectionKit(
    image,
    language,
    refs,
    otherPageHelp(routes.contact()),
  );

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

  const heading = mainSection(
    HEADING,
    {
      eyebrow: text({
        es: [
          'Etiqueta superior',
          'Línea pequeña sobre el título de la página.',
        ],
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
    },
    {
      es: [
        'Encabezado',
        'El título principal de la página, con su etiqueta y su párrafo. Va una sola vez.',
      ],
      en: 'The main title of the page, with its label and paragraph. It goes once.',
    },
  );

  const contact = t(
    section('contact').extend({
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
                'Tarjeta de dirección. La dirección y la ciudad salen de los ajustes. Sin dirección en los ajustes, la tarjeta no se muestra. Su enlace va al mapa de esta página cuando se muestra; si no, a la ruta de la tienda en Google Maps.',
              ],
              en: 'Address card. The address and city come from the settings. Without an address in the settings, the card is not shown. Its link goes to the map of this page when it is shown; otherwise to the directions in Google Maps.',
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
    }),
    {
      es: [
        'Contacto',
        'Las tarjetas de contacto y el formulario, en una sola sección. Va una sola vez, esté oculta o no: la página tiene un solo formulario.',
      ],
      en: 'Contact cards and the form, in one section. It goes once, hidden or not: the page has one form.',
    },
  );

  // The map's anchor is fixed, so the section has none of its own: it is the one `mapa` on the page.
  const map = t(
    section('map')
      .omit({ anchor: true })
      .extend({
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
        'El mapa de la tienda, con su texto de espera y el botón de cómo llegar. Sin ubicación en los ajustes ni enlace de respaldo, no se muestra. Va una sola vez, esté oculto o no; su ancla es siempre "mapa".',
      ],
      en: 'The store map, with its placeholder text and directions button. With no location in the settings and no fallback link it is not shown. It goes once, hidden or not; its anchor is always "mapa".',
    },
  );

  return z.object({
    meta,
    sections: t(
      z
        .array(z.discriminatedUnion('type', [heading, contact, map, ...shared]))
        .superRefine((sections, ctx) => {
          // A page with a map reserves its anchor: no other section may take it.
          const reserved = sections.some((s) => s.type === 'map')
            ? [CONTACT_MAP_ANCHOR]
            : [];
          sectionRules(language, HEADING, reserved)(sections, ctx);
          // The contact section holds the page's only form, and the map has one fixed anchor: each goes once.
          // A repeat is refused whatever its `hidden` says, so a hidden repeat is refused too.
          for (const type of ['contact', 'map'] as const) {
            const at = sections.flatMap((s, index) =>
              s.type === type ? [index] : [],
            );
            for (const index of at.slice(1)) {
              ctx.addIssue({
                code: 'custom',
                message: message('sectionRepeated', language, {
                  section: ONCE_NAMES[type][language],
                }),
                path: [index, 'type'],
              });
            }
          }
        }),
      {
        es: [
          'Secciones',
          'Las secciones de la página, en el orden en que se muestran. Cada una tiene sus propios textos: editar aquí las preguntas u otra sección no cambia los de Inicio.',
        ],
        en: 'The sections of the page, in page order. Each holds its own words: editing the questions or another section here does not change the home page.',
      },
    ),
  });
};
