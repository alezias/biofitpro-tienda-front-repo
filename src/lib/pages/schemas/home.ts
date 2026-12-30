/**
 * Copy of the home page (src/content/pages/home.yaml): a list of sections, shown in list order.
 * Each section names its kind in `type`; the list may reorder, hide or repeat them.
 * The `pages` union in ../schema.ts adds the `template` field.
 *
 * Headings take words between *asterisks* to mark them for emphasis.
 * The English help of each field is its explanation in docs/content-model.md (the master glossary).
 */
import { z } from 'astro/zod';
import type { CatalogRef } from '../../commerce/schema';
import { message } from '../../content-messages';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { type ImageFactory, sharedFields } from '../shared';

interface SectionIssue {
  message: string;
  path: (string | number)[];
}

/** An anchor: the lowercase letters, digits and hyphens of a name in a link (/#name). */
const ANCHOR_FORMAT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The anchor of one question of a faq section, if the item has one (a string). */
function questionAnchor(item: object): string | undefined {
  return 'anchor' in item && typeof item.anchor === 'string'
    ? item.anchor
    : undefined;
}

/**
 * Rules across the fields of a section or across sections: an anchor is used once on the page (a
 * second one would make /#name ambiguous), questions included, the producto hero needs its packshots,
 * and a list of products shows each one once.
 */
function sectionIssues(
  sections: readonly {
    type: string;
    anchor?: string | undefined;
    variant?: string;
    packshots?: readonly unknown[] | undefined;
    products?: readonly (string | { id: string })[];
    items?: readonly object[];
  }[],
  language: Language,
): SectionIssue[] {
  const issues: SectionIssue[] = [];
  const seen = new Set<string>();
  const use = (anchor: string, path: (string | number)[]) => {
    if (seen.has(anchor)) {
      issues.push({
        message: message('anchorUsed', language, { anchor }),
        path,
      });
    }
    seen.add(anchor);
  };
  sections.forEach((section, index) => {
    if (section.anchor !== undefined) use(section.anchor, [index, 'anchor']);
    if (section.type === 'faq') {
      section.items?.forEach((item, itemIndex) => {
        const anchor = questionAnchor(item);
        if (anchor !== undefined)
          use(anchor, [index, 'items', itemIndex, 'anchor']);
      });
    }
    if (
      section.type === 'hero' &&
      section.variant === 'producto' &&
      section.packshots === undefined
    ) {
      issues.push({
        message: message('heroNeedsPackshots', language),
        path: [index, 'packshots'],
      });
    }
    const listed = new Set<string>();
    section.products?.forEach((link, linkIndex) => {
      const product = typeof link === 'string' ? link : link.id;
      if (listed.has(product)) {
        issues.push({
          message: message('productRepeated', language, { product }),
          path: [index, 'products', linkIndex],
        });
      }
      listed.add(product);
    });
  });
  return issues;
}

/** How the home page links to the catalog. */
export interface CatalogRefs {
  product: CatalogRef;
  category: CatalogRef;
}

export function homeSchema(
  image: ImageFactory,
  language: Language = DEFAULT_LANGUAGE,
  refs: CatalogRefs = { product: z.string(), category: z.string() },
) {
  const { t, text, link, meta, picture } = sharedFields(language);
  const photo = picture.bind(null, image);

  /** The heading every section but the hero has. */
  const headingShape = {
    eyebrow: text({
      es: ['Antetítulo', 'Línea pequeña sobre el título.'],
      en: 'Small line above the title.',
    }),
    title: text({
      es: [
        'Título',
        'Título de la sección. Las palabras entre *asteriscos* se resaltan.',
      ],
      en: 'Heading. Words between *asterisks* are emphasized.',
    }),
  };

  /** Fields every section has: its kind, whether it is hidden, and its anchor on the page. */
  const section = <T extends string>(type: T) =>
    z.object({
      type: t(z.literal(type), {
        es: [
          'Tipo de sección',
          'Tipo de sección. Se fija al agregarla; no lo cambies.',
        ],
        en: 'Kind of section. Set when the section is added; do not change it.',
      }),
      hidden: t(z.boolean().default(false), {
        es: [
          'Oculta',
          'Oculta la sección sin borrar su texto. El pie de página y los enlaces de ayuda van al ancla "preguntas": si ocultas la sección que la tiene, esos enlaces quedan sin destino.',
        ],
        en: 'Hide the section without deleting its copy. The footer and help links go to the anchor "preguntas": hiding the section that has it leaves them pointing at nothing.',
      }),
      anchor: t(
        z
          .string()
          .regex(ANCHOR_FORMAT, message('anchorFormat', language))
          .optional(),
        {
          es: [
            'Ancla',
            'Nombre de la sección en un enlace (/#nombre): letras minúsculas, números y guiones. Cada ancla se usa una sola vez en la página. El pie de página y los enlaces de ayuda van a "preguntas": déjala en la sección de preguntas.',
          ],
          en: 'Name of the section in a link (/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. The footer and help links go to "preguntas", so keep it on the questions section.',
        },
      ),
    });

  const hero = t(
    section('hero').extend({
      variant: t(z.enum(['lifestyle', 'producto']).default('lifestyle'), {
        es: [
          'Variante de portada',
          'Tipo de portada: lifestyle (foto a todo el ancho tras el texto) o producto (productos junto al texto, con una tarjeta de producto). Cada variante muestra solo los campos que usa.',
        ],
        en: 'Hero variant: lifestyle (full-width photo behind the copy) or producto (packshots beside the copy, with a product card). Each variant shows only the fields it needs.',
      }),
      eyebrow: text({
        es: ['Antetítulo', 'Línea pequeña sobre el título principal.'],
        en: 'Small line above the headline.',
      }),
      headline: text({
        es: [
          'Título',
          'Título principal. Las palabras entre *asteriscos* se resaltan.',
        ],
        en: 'Main heading. Words between *asterisks* are emphasized.',
      }),
      lead: text({
        es: ['Texto', 'Párrafo bajo el título principal.'],
        en: 'Paragraph under the headline.',
      }),
      primaryButton: link({
        es: [
          'Botón principal',
          'Texto y destino del botón principal de la portada. El botón de WhatsApp se configura aparte.',
        ],
        en: 'Main button.',
      }),
      whatsappButtonLabel: text({
        es: [
          'Botón de WhatsApp',
          'Texto del botón que abre WhatsApp. El número sale de los ajustes.',
        ],
        en: 'Text of the button that opens WhatsApp. The number comes from the settings.',
      }),
      whatsappButtonShortLabel: text({
        es: [
          'Botón de WhatsApp en el teléfono',
          'Texto corto del botón de WhatsApp en el teléfono, p. ej. "Consultar". Vacío: el teléfono muestra el texto completo. El texto completo sigue siendo el nombre del botón para lectores de pantalla.',
        ],
        en: 'Short text of the WhatsApp button on a phone, e.g. "Consultar". Empty: the phone shows the full text. The full text stays the name of the button for screen readers.',
      }).optional(),
      chips: t(
        z
          .array(
            text(
              {
                es: [
                  'Etiqueta',
                  'Una insignia pequeña bajo los botones. Puedes usar {threshold}, {surcharge} y {store}: el sitio los rellena.',
                ],
                en: 'One small badge under the buttons. You can use {threshold}, {surcharge} and {store}: the site fills them in.',
              },
              STORE_TOKENS,
            ),
          )
          .min(1)
          .max(3),
        {
          es: [
            'Etiquetas',
            'De una a tres insignias pequeñas bajo los botones, p. ej. el aviso de envío gratis. La primera lleva un camión; las demás, un visto. Se ven en tableta y computadora; en el teléfono no.',
          ],
          en: 'One to three small badges under the buttons, e.g. the free-shipping note. The first gets a truck, the others a check. They show on tablets and computers, not on a phone.',
        },
      ),
      // A cleared field saved as empty text means no card; a reference to "" would name no entry.
      featuredProduct: t(
        z
          .preprocess(
            (value) => (value === '' ? undefined : value),
            refs.product.optional(),
          )
          .optional(),
        {
          es: [
            'Producto de la tarjeta',
            'Producto cuya tarjeta va sobre la imagen. Vacío: sin tarjeta.',
          ],
          en: 'The product whose card sits on the picture. Empty: no card.',
        },
      ),
      packshots: t(
        z
          .array(
            t(refs.product, {
              es: [
                'Producto',
                'Un producto. El primero es el grande; el segundo se superpone.',
              ],
              en: 'One packshot. The first is the large one; the second overlaps it.',
            }),
          )
          .min(1)
          .max(2)
          .optional(),
        {
          es: [
            'Productos de portada',
            'Productos de la portada de tipo producto: uno o dos, en orden. Esa variante los exige; la variante lifestyle no los muestra.',
          ],
          en: 'Packshots of the producto variant: one or two products, in order. Required by that variant; the lifestyle variant does not show them.',
        },
      ),
      image: photo({
        es: [
          'Imagen de portada',
          'Imagen grande junto al título (variante lifestyle).',
        ],
        en: 'Large picture beside the headline (lifestyle variant).',
      }).optional(),
    }),
    {
      es: ['Portada', 'Banner superior de la página de inicio.'],
      en: 'Top banner of the home page.',
    },
  );

  const categories = t(
    section('categories')
      .extend(headingShape)
      .extend({
        link: link({
          es: ['Enlace de la sección', 'Enlace junto al título.'],
          en: 'Link beside the title.',
        }),
        handles: t(
          z
            .array(
              t(refs.category, {
                es: ['Categoría', 'Una categoría. Se muestran en este orden.'],
                en: 'One category tile. They show in this order.',
              }),
            )
            .min(2)
            .max(12),
          {
            es: [
              'Categorías mostradas',
              'De dos a doce categorías, en orden. Dos o tres ocupan una fila en el escritorio; con más, cuatro por fila. En el teléfono, dos por fila, y una sola al final si el número es impar.',
            ],
            en: 'Two to twelve category tiles, in order. Two or three fill one row on a computer; with more, four to a row. On the phone, two to a row, and an odd last one takes the full row.',
          },
        ),
      }),
    {
      es: ['Categorías', 'Categorías en cuadros.'],
      en: 'Category tiles.',
    },
  );

  const featured = t(
    section('featured')
      .extend(headingShape)
      .extend({
        link: link({
          es: ['Enlace de la sección', 'Enlace junto al título.'],
          en: 'Link beside the title.',
        }),
        products: t(
          z
            .array(
              t(refs.product, {
                es: ['Producto', 'Un producto. Se muestran en este orden.'],
                en: 'One product card. They show in this order.',
              }),
            )
            .min(1)
            .max(8),
          {
            es: [
              'Productos mostrados',
              'De uno a ocho productos, en orden: cuatro por fila, dos en el teléfono. Cada producto una sola vez.',
            ],
            en: 'One to eight products, in order: four to a row, two on the phone. Each product once.',
          },
        ),
      }),
    {
      es: [
        'Destacados',
        'Productos destacados: de uno a ocho, en el orden de la lista.',
      ],
      en: 'Featured products: one to eight, in the order of the list.',
    },
  );

  const howToOrder = t(
    section('howToOrder')
      .extend(headingShape)
      .extend({
        steps: t(
          z
            .array(
              t(
                z.object({
                  number: text({
                    es: ['Número', 'Número del paso. Ej.: "01".'],
                    en: 'Number on the step, e.g. "01".',
                  }),
                  title: text({
                    es: [
                      'Título del paso',
                      'Título del paso, en negrita bajo el número. Ej.: "Elige tus productos".',
                    ],
                    en: 'Heading of the step.',
                  }),
                  text: text(
                    {
                      es: [
                        'Texto del paso',
                        'Párrafo del paso. Puedes usar {threshold}, {surcharge} y {store}: el sitio los rellena.',
                      ],
                      en: 'Paragraph of the step. You can use {threshold}, {surcharge} and {store}: the site fills them in.',
                    },
                    STORE_TOKENS,
                  ),
                }),
                {
                  es: [
                    'Paso',
                    'Número, título y texto de un paso, en el orden de la lista.',
                  ],
                  en: 'One step.',
                },
              ),
            )
            .min(3)
            .max(5),
          {
            es: [
              'Pasos',
              'De tres a cinco pasos, en orden, uno junto al otro en pantallas anchas.',
            ],
            en: 'Three to five steps, in order, side by side on wide screens.',
          },
        ),
        button: t(
          z.object({
            label: text({
              es: ['Texto del botón', 'Texto del botón; lleva a la tienda.'],
              en: 'Text of the button; it goes to the shop.',
            }),
          }),
          {
            es: ['Botón de inicio de pedido', 'Botón que empieza un pedido.'],
            en: 'Button that starts an order.',
          },
        ),
      }),
    {
      es: ['Cómo pedir', 'Cómo pedir, en tres a cinco pasos.'],
      en: 'How to order, in three to five steps.',
    },
  );

  const goals = t(
    section('goals')
      .extend(headingShape)
      .extend({
        lead: text({
          es: ['Texto', 'Párrafo bajo el título.'],
          en: 'Paragraph under the title.',
        }),
        items: t(
          z
            .array(
              t(
                z.object({
                  number: text({
                    es: ['Número', 'Número de la tarjeta. Ej.: "01".'],
                    en: 'Number on the card, e.g. "01".',
                  }),
                  title: text({
                    es: [
                      'Título del objetivo',
                      'Título de la tarjeta de objetivo, en cursiva y letra grande bajo la foto. Ej.: "Ganar masa".',
                    ],
                    en: 'Heading of the goal.',
                  }),
                  text: text({
                    es: ['Texto del objetivo', 'Párrafo del objetivo.'],
                    en: 'Paragraph of the goal.',
                  }),
                  image: photo({
                    es: [
                      'Imagen del objetivo',
                      'Foto de la parte superior de la tarjeta. Sin foto, ese espacio queda vacío.',
                    ],
                    en: 'Picture of the goal.',
                  }).optional(),
                  link: link({
                    es: [
                      'Enlace del objetivo',
                      'Enlace a una categoría o a la tienda.',
                    ],
                    en: 'Link to a category or to the shop.',
                  }),
                }),
                {
                  es: [
                    'Objetivo',
                    'Número, foto, título, texto y enlace de una tarjeta de objetivo.',
                  ],
                  en: 'One goal card.',
                },
              ),
            )
            .min(1)
            .max(4),
          {
            es: [
              'Objetivos',
              'De una a cuatro tarjetas de objetivo, en orden.',
            ],
            en: 'One to four goal cards, in order.',
          },
        ),
      }),
    {
      es: ['Tu objetivo', 'Objetivos: caminos para elegir.'],
      en: 'Goals: routes to choose from.',
    },
  );

  const combos = t(
    section('combos')
      .extend(headingShape)
      .extend({
        lead: text({
          es: ['Texto', 'Párrafo bajo el título.'],
          en: 'Paragraph under the title.',
        }),
        link: link({
          es: [
            'Enlace de la sección',
            'Enlace junto al título, a todos los combos.',
          ],
          en: 'Link beside the title, to all the combos.',
        }),
      }),
    {
      es: [
        'Combos',
        'Combos: los productos marcados como combo. La sección muestra 3 como máximo, en el orden de «Combos primero» de la página Tienda y después en el del catálogo; el resto solo está en la tienda.',
      ],
      en: 'Combos: the products flagged as combos. The section shows at most 3, in the order of "Combos primero" on the shop page and then catalog order; the rest are only in the shop.',
    },
  );

  const faq = t(
    section('faq')
      .extend(headingShape)
      .extend({
        lead: text(
          {
            es: [
              'Texto',
              'Párrafo bajo el título. Puedes usar {threshold}, {surcharge} y {store}: el sitio los rellena.',
            ],
            en: 'Paragraph under the title. You can use {threshold}, {surcharge} and {store}: the site fills them in.',
          },
          STORE_TOKENS,
        ),
        askLabel: text({
          es: ['Botón de WhatsApp', 'Botón bajo las preguntas; abre WhatsApp.'],
          en: 'Button under the questions; it opens WhatsApp.',
        }),
        askMessage: text(
          {
            es: [
              'Mensaje de la pregunta',
              'Texto del mensaje que abre WhatsApp con el botón de preguntas. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
            ],
            en: 'Text of the message that opens in WhatsApp with the question button. Placeholder: {store}.',
          },
          STORE_TOKENS,
        ),
        items: t(
          z
            .array(
              t(
                z.object({
                  anchor: t(
                    z
                      .string()
                      .regex(ANCHOR_FORMAT, message('anchorFormat', language))
                      .optional(),
                    {
                      es: [
                        'Ancla',
                        'Nombre de la pregunta en un enlace (/#nombre): letras minúsculas, números y guiones. Cada ancla se usa una sola vez en la página. Puede quedar vacía: la pregunta se muestra igual, sin enlace. Los enlaces del pie de página a esta pregunta usan ese nombre (/#nombre); si la pregunta no se muestra, el enlace va a las preguntas.',
                      ],
                      en: 'Name of the question in a link (/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. It can stay empty: the question shows without a link. A footer or menu link to this question uses that name (/#name); when the question is not shown, the link goes to the questions.',
                    },
                  ),
                  question: text({
                    es: [
                      'Pregunta',
                      'La pregunta: se ve siempre, y al tocarla se abre la respuesta.',
                    ],
                    en: 'Question.',
                  }),
                  answer: text(
                    {
                      es: [
                        'Respuesta',
                        'La respuesta, que se abre al tocar la pregunta. Puedes usar {threshold}, {surcharge} y {store}: el sitio los rellena.',
                      ],
                      en: 'The answer, which opens when the question is tapped. You can use {threshold}, {surcharge} and {store}: the site fills them in.',
                    },
                    STORE_TOKENS,
                  ),
                }),
                {
                  es: [
                    'Pregunta y respuesta',
                    'Cada bloque es una pregunta con su respuesta, en el orden de la lista.',
                  ],
                  en: 'One question and its answer.',
                },
              ),
            )
            .min(1)
            .max(12),
          {
            es: [
              'Preguntas',
              'De una a doce preguntas, en orden. La primera se muestra abierta.',
            ],
            en: 'One to twelve questions, in order. The first one is open.',
          },
        ),
      }),
    {
      es: [
        'Preguntas frecuentes',
        'Título, texto, botón de WhatsApp y la lista de preguntas de esta sección.',
      ],
      en: 'Frequently asked questions.',
    },
  );

  const offers = t(
    section('offers')
      .extend(headingShape)
      .extend({
        lead: text({
          es: ['Texto', 'Párrafo bajo el título.'],
          en: 'Paragraph under the title.',
        }),
        buttonLabel: text({
          es: [
            'Texto del botón',
            'Texto del botón que abre WhatsApp con el mensaje de ofertas ya escrito. El mensaje está en los ajustes de WhatsApp.',
          ],
          en: 'Button that opens WhatsApp with the offers message already written. The message is in the WhatsApp settings.',
        }),
        helper: text({
          es: ['Nota', 'Nota pequeña bajo el botón.'],
          en: 'Small note under the button.',
        }),
      }),
    {
      es: [
        'Ofertas por WhatsApp',
        'Ofertas por WhatsApp: un botón que abre el chat con el mensaje listo.',
      ],
      en: 'Offers by WhatsApp: a button that opens the chat with the message ready.',
    },
  );

  const social = t(
    section('social')
      .extend(headingShape)
      .extend({
        lead: text({
          es: ['Texto', 'Párrafo bajo el título.'],
          en: 'Paragraph under the title.',
        }),
        instagram: t(
          z.object({
            name: text({
              es: [
                'Nombre de la red',
                'Nombre de la red en la tarjeta. Ej.: "Instagram".',
              ],
              en: 'Name of the network on the card, e.g. "Instagram".',
            }),
            followLabel: text({
              es: [
                'Botón seguir',
                'Texto del botón que lleva al perfil de Instagram para seguir la cuenta.',
              ],
              en: 'Text of the follow button.',
            }),
            profileLabel: text({
              es: ['Botón del perfil', 'Texto del botón que abre el perfil.'],
              en: 'Text of the button that opens the profile.',
            }),
            posts: t(
              z
                .array(
                  t(
                    z.object({
                      image: photo({
                        es: [
                          'Imagen de la publicación',
                          'Foto del cuadro de la publicación. Cada cuadro enlaza a Instagram; sin foto, queda vacío.',
                        ],
                        en: 'Picture of the post.',
                      }).optional(),
                      video: t(z.boolean().default(false), {
                        es: [
                          'Es video',
                          'Indica si la publicación es un video; lleva una marca de reproducción.',
                        ],
                        en: 'Whether the post is a video; it gets a play mark.',
                      }),
                    }),
                    {
                      es: [
                        'Publicación',
                        'Foto y marca de video de un cuadro de la cuadrícula.',
                      ],
                      en: 'One post tile.',
                    },
                  ),
                )
                .min(3)
                .max(9),
              {
                es: [
                  'Publicaciones',
                  'De tres a nueve publicaciones recientes, en orden, tres por fila.',
                ],
                en: 'Three to nine latest posts, in order, three to a row.',
              },
            ),
          }),
          {
            es: [
              'Instagram',
              'Bloque de Instagram: nombre, botón de seguir, publicaciones y botón del perfil. El usuario y el enlace salen de los ajustes.',
            ],
            en: 'Instagram card.',
          },
        ),
        tiktok: t(
          z.object({
            name: text({
              es: [
                'Nombre de la red',
                'Nombre de la red en la tarjeta. Ej.: "TikTok".',
              ],
              en: 'Name of the network on the card, e.g. "TikTok".',
            }),
            followLabel: text({
              es: [
                'Botón seguir',
                'Texto del botón que lleva al perfil de TikTok para seguir la cuenta.',
              ],
              en: 'Text of the follow button.',
            }),
            fallbackLabel: text({
              es: [
                'Enlace de respaldo',
                'Enlace al perfil de TikTok, que se muestra cuando el contenido incrustado está bloqueado.',
              ],
              en: 'Link to the TikTok profile, shown when the embed is blocked.',
            }),
            snapshots: t(
              z
                .object({
                  mobile: photo({
                    es: [
                      'Captura estrecha',
                      'Imagen de la tarjeta de TikTok estrecha, como se ve en un teléfono, mientras carga el contenido real. Usa una captura del diseño estrecho del widget de TikTok. Sin imagen, en su lugar se ven las portadas de videos.',
                    ],
                    en: 'Picture of the narrow TikTok card, as on a phone, shown while the live content loads. Use a screenshot of the narrow layout of the TikTok widget. With no picture, the video covers show instead.',
                  }).optional(),
                  desktop: photo({
                    es: [
                      'Captura ancha',
                      'Imagen de la tarjeta de TikTok ancha, como se ve en una computadora, mientras carga el contenido real. Usa una captura del diseño ancho del widget de TikTok. Sin imagen, en su lugar se ven las portadas de videos.',
                    ],
                    en: 'Picture of the wide TikTok card, as on a computer, shown while the live content loads. Use a screenshot of the wide layout of the TikTok widget. With no picture, the video covers show instead.',
                  }).optional(),
                })
                .default({}),
              {
                es: [
                  'Capturas del widget',
                  'Capturas del widget de TikTok, que se ven en la tarjeta hasta que carga el contenido real, para que el cambio apenas se note. Un ancho sin captura muestra las portadas de videos. Los números de una captura se desactualizan: el contenido real muestra los verdaderos.',
                ],
                en: 'Screenshots of the TikTok widget, shown in the card until the live embed has loaded so the swap is hardly noticed. A width with no screenshot shows the video covers instead. The numbers in a screenshot go stale: the live embed shows the real ones.',
              },
            ),
            covers: t(
              z
                .array(
                  photo({
                    es: ['Portada', 'Portada de un video de TikTok.'],
                    en: 'Cover of one TikTok video.',
                  }),
                )
                .max(6)
                .default([]),
              {
                es: [
                  'Portadas de videos',
                  'Hasta seis portadas de videos, que se ven en la tarjeta hasta que carga TikTok, en cualquier ancho sin captura; los cuadros vacíos ocupan el lugar de las que falten.',
                ],
                en: 'Up to six video covers, shown in the card until the TikTok embed has loaded, for any width that has no screenshot; empty tiles take the place of any missing.',
              },
            ),
          }),
          {
            es: [
              'TikTok',
              'Bloque de TikTok: nombre, botón de seguir, respaldo y capturas. El usuario y el enlace salen de los ajustes.',
            ],
            en: 'TikTok card.',
          },
        ),
      }),
    {
      es: [
        'Redes',
        'Redes sociales: Instagram y TikTok. Cada red sale de su cuenta en los ajustes de la tienda; sin ninguna cuenta, la sección no se muestra.',
      ],
      en: 'Social networks: Instagram and TikTok. Each one comes from its account in the store settings; with no account, the section is not shown.',
    },
  );

  return t(
    z.object({
      meta,
      sections: t(
        z
          .array(
            z.discriminatedUnion('type', [
              hero,
              categories,
              featured,
              howToOrder,
              goals,
              combos,
              faq,
              offers,
              social,
            ]),
          )
          .superRefine((sections, ctx) => {
            for (const issue of sectionIssues(sections, language)) {
              ctx.addIssue({ code: 'custom', ...issue });
            }
          }),
        {
          es: [
            'Secciones',
            'Las secciones de la página, en el orden en que se muestran.',
          ],
          en: 'The sections of the page, in page order.',
        },
      ),
    }),
    {
      es: [
        'Página de inicio',
        'Todo el contenido de la página de inicio: su SEO y la lista de secciones.',
      ],
      en: 'Copy of the home page.',
    },
  );
}
