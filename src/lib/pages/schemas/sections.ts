/**
 * The section types that the pages made of a list of sections share: their fields, the rules across a
 * list, and what differs between pages (the help of `hidden` and `anchor`, and the section that holds the
 * page's main title). A page schema adds its own types to the shared ones (./home.ts, ./about.ts).
 *
 * The English help of each field is its explanation in docs/content-model.md (the master glossary).
 */
import { z } from 'astro/zod';
import type { CatalogRef } from '../../commerce/schema';
import { type Message, message } from '../../content-messages';
import type { FieldText, Language } from '../../content-text';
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
  reserved: readonly string[],
): SectionIssue[] {
  const issues: SectionIssue[] = [];
  // An anchor the page reserves for its own element (the map's `mapa`) counts as used from the start.
  const seen = new Set<string>(reserved);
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

/** The section that holds a page's main title: it is in the list exactly once and is always shown. */
export interface MainSection<T extends string = string> {
  type: T;
  /** The name the editor knows the section by. */
  name: Message;
}

function mainSectionIssues(
  sections: readonly { type: string }[],
  main: MainSection,
  language: Language,
): SectionIssue[] {
  const values = { section: main.name[language] };
  const at = sections.flatMap((section, index) =>
    section.type === main.type ? [index] : [],
  );
  if (at.length === 0) {
    return [
      { message: message('mainSectionMissing', language, values), path: [] },
    ];
  }
  return at.slice(1).map((index) => ({
    message: message('mainSectionRepeated', language, values),
    path: [index, 'type'],
  }));
}

/**
 * The check of a page's whole list: the rules of every list, its main section when it has one, and the
 * anchors the page reserves (`reserved`).
 */
export function sectionRules(
  language: Language,
  main?: MainSection,
  reserved: readonly string[] = [],
) {
  return (
    sections: Parameters<typeof sectionIssues>[0],
    ctx: z.RefinementCtx,
  ) => {
    const issues = [
      ...sectionIssues(sections, language, reserved),
      ...(main ? mainSectionIssues(sections, main, language) : []),
    ];
    for (const issue of issues) ctx.addIssue({ code: 'custom', ...issue });
  };
}

/** How a page links to the catalog. */
export interface CatalogRefs {
  product: CatalogRef;
  category: CatalogRef;
}

/** Catalog links typed as plain handles. */
export const TYPED_REFS: CatalogRefs = {
  product: z.string(),
  category: z.string(),
};

/** What differs between pages in the help of the shared fields. */
export interface PageHelp {
  hidden: FieldText;
  anchor: FieldText;
  questionAnchor: FieldText;
  /** Added to the help of each shared section type. */
  note?: Message;
}

/** The help of a page other than the home page, at the address given: its sections hold their own words. */
export function otherPageHelp(address: string): PageHelp {
  return {
    hidden: {
      es: ['Oculta', 'Oculta la sección sin borrar su texto.'],
      en: 'Hide the section without deleting its copy.',
    },
    anchor: {
      es: [
        'Ancla',
        `Nombre de la sección en un enlace a esta página (${address}#nombre): letras minúsculas, números y guiones. Cada ancla se usa una sola vez en la página. Los enlaces /#nombre van a las secciones de Inicio, no a esta.`,
      ],
      en: `Name of the section in a link to this page (${address}#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. Links to /#name go to the sections of the home page, not to these.`,
    },
    questionAnchor: {
      es: [
        'Ancla',
        `Nombre de la pregunta en un enlace a esta página (${address}#nombre): letras minúsculas, números y guiones. Cada ancla se usa una sola vez en la página. Puede quedar vacía.`,
      ],
      en: `Name of the question in a link to this page (${address}#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. It can stay empty.`,
    },
    note: {
      es: 'Tiene sus propios textos: cambiarlos aquí no cambia los de Inicio.',
      en: 'It holds its own words: changing them here does not change the home page.',
    },
  };
}

/**
 * The section types of one page, labelled in one language. `shared` lists the types every page may use,
 * in the order the editor offers them; `section` and `mainSection` start a page's own types.
 */
export function sectionKit(
  image: ImageFactory,
  language: Language,
  refs: CatalogRefs,
  help: PageHelp,
) {
  const { t, text, link, picture } = sharedFields(language);
  const photo = picture.bind(null, image);

  /** The section type, with the page's note after its help. */
  const noted = <S extends z.ZodType>(schema: S): S => {
    const { note } = help;
    if (!note) return schema;
    const meta = schema.meta();
    return schema.meta({
      ...meta,
      description: `${meta?.description} ${note[language]}`,
    }) as S;
  };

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
      hidden: t(z.boolean().default(false), help.hidden),
      anchor: t(
        z
          .string()
          .regex(ANCHOR_FORMAT, message('anchorFormat', language))
          .optional(),
        help.anchor,
      ),
    });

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
                    es: [
                      'Número',
                      'Número del paso. Ej.: "01". Vacío: el paso va sin número.',
                    ],
                    en: 'Number on the step, e.g. "01". Empty: the step has no number.',
                  }).optional(),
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
                    es: [
                      'Número',
                      'Número de la tarjeta. Ej.: "01". Vacío: la tarjeta va sin número.',
                    ],
                    en: 'Number on the card, e.g. "01". Empty: the card has no number.',
                  }).optional(),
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
        'Combos: los productos marcados como combo. La sección muestra 3 como máximo, en el orden del catálogo; el resto solo está en la tienda.',
      ],
      en: 'Combos: the products flagged as combos. The section shows at most 3, in catalog order; the rest are only in the shop.',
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
                    help.questionAnchor,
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

  /**
   * The section with the page's main title, with its own fields. It has no `hidden` field, so it is
   * always shown: a file that still carries one loses it when read. Its help says that it can move.
   */
  const mainSection = <T extends string, F extends z.ZodRawShape>(
    { type }: MainSection<T>,
    fields: F,
    { es: [title, description], en }: FieldText,
  ) =>
    t(section(type).omit({ hidden: true }).extend(fields), {
      es: [
        title,
        `${description} Puedes moverla en la lista, pero siempre se muestra.`,
      ],
      en: `${en} It can move in the list, but it is always shown.`,
    });

  return {
    headingShape,
    section,
    mainSection,
    shared: [
      noted(categories),
      noted(featured),
      noted(howToOrder),
      noted(goals),
      noted(combos),
      noted(faq),
      noted(offers),
      noted(social),
    ] as const,
  };
}
