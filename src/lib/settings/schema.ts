/**
 * Schema of the `settings` collection: one YAML file per settings group in src/content/settings/
 * (see src/content.config.ts). The schema is a discriminated union on `kind`, so a CMS shows each
 * file the form of its group. Every field has a label (the schema `title`) and help (its description),
 * which the CMS reads; each exists in Spanish and English (../content-text.ts) and the schema is built
 * for one of them. The English help of each field is its explanation in docs/content-model.md.
 */
import { z } from 'astro/zod';
import {
  GA4_ID_PATTERN,
  META_PIXEL_ID_PATTERN,
  TIKTOK_PIXEL_ID_PATTERN,
} from '../analytics/ids';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
  labeler,
} from '../content-text';

/** Digits only, country code first. 8 to 15 digits is the E.164 range, so 15 is the top. */
export const phoneSchema = z.string().regex(/^\d{8,15}$/);

/** The helpers every group uses, labelled in one language. */
function fieldKit(language: Language) {
  const t = labeler(language);

  const kind = <K extends string>(name: K) =>
    t(z.literal(name), {
      es: [
        'Tipo de ajustes',
        'Grupo de ajustes que guarda este archivo. Se fija al crear el archivo; no lo cambies.',
      ],
      en: 'Which settings group this file holds. Set when the file is created; do not change it.',
    });

  const text = (field: FieldText) => t(z.string().min(1), field);

  /** Links and the map go into href and iframe src, and the CMS edits them: only https is allowed. */
  const httpsUrl = (field: FieldText) =>
    t(z.url({ protocol: /^https$/ }), field);

  /** A link that may also be left empty, as a cleared form field leaves it: empty means "not set". */
  const optionalHttpsUrl = (field: FieldText) =>
    t(
      z.union([z.literal(''), z.url({ protocol: /^https$/ })]).optional(),
      field,
    );

  /** A count in copy: the text for exactly one, and the text for any other number. */
  const plural = (field: FieldText) =>
    t(
      z.object({
        one: text({
          es: [
            'Uno',
            'Texto para exactamente uno. Conserva {n}: el sitio lo reemplaza por el número.',
          ],
          en: 'Text for exactly one. Placeholder: {n}.',
        }),
        many: text({
          es: [
            'Varios',
            'Texto para cualquier otro número. Conserva {n}: el sitio lo reemplaza por el número.',
          ],
          en: 'Text for any other number. Placeholder: {n}.',
        }),
      }),
      field,
    );

  /** A search-engine verification token: one word, with no spaces, quotes or angle brackets. Empty or missing means off. */
  const verificationToken = (field: FieldText) =>
    t(
      z.union([z.literal(''), z.string().regex(/^[^\s"'<>]+$/)]).optional(),
      field,
    );

  /** An optional service ID: left out or empty means the service is off; anything else must match its pattern. */
  const serviceId = (pattern: RegExp, field: FieldText) =>
    t(z.union([z.literal(''), z.string().regex(pattern)]).optional(), field);

  return {
    t,
    kind,
    text,
    httpsUrl,
    optionalHttpsUrl,
    plural,
    verificationToken,
    serviceId,
  };
}

type Kit = ReturnType<typeof fieldKit>;

const storeSchema = ({ t, kind, text, httpsUrl, optionalHttpsUrl }: Kit) => {
  const social = (network: string, field: FieldText) =>
    t(
      z.object({
        handle: text({
          es: [
            `Usuario de ${network}`,
            `Usuario de ${network}, tal como se muestra en el sitio.`,
          ],
          en: `${network} handle, as shown on the site.`,
        }),
        url: httpsUrl({
          es: [
            `Enlace de ${network}`,
            `Enlace del perfil de ${network} (solo https).`,
          ],
          en: `${network} profile link.`,
        }),
      }),
      field,
    );

  return z.object({
    kind: kind('store'),
    city: text({
      es: [
        'Ciudad',
        'Línea de ciudad del pie de página y del bloque de contacto.',
      ],
      en: 'City line of the footer and the contact block.',
    }),
    address: text({
      es: [
        'Dirección',
        'Dirección de la tienda, en el pie de página y en el bloque de contacto.',
      ],
      en: 'Street address, in the footer and the contact block.',
    }),
    hours: text({
      es: [
        'Horario',
        'Línea de horario de atención, en el bloque de contacto.',
      ],
      en: 'Opening hours line, in the contact block.',
    }),
    tiktok: social('TikTok', {
      es: ['TikTok', 'Cuenta de TikTok.'],
      en: 'TikTok account.',
    }),
    instagram: social('Instagram', {
      es: ['Instagram', 'Cuenta de Instagram.'],
      en: 'Instagram account.',
    }),
    linktree: httpsUrl({
      es: [
        'Enlace de Linktree',
        'Dirección de la página de enlaces (Linktree); solo https.',
      ],
      en: 'Link page URL (Linktree).',
    }),
    freeShippingThreshold: t(z.number().nonnegative(), {
      es: [
        'Envío gratis desde',
        'Subtotal en dólares desde el cual el envío es gratis. El anuncio, el carrito y el mensaje de WhatsApp lo usan.',
      ],
      en: 'Subtotal in dollars from which shipping is free. The announcement, the cart and the WhatsApp message use it.',
    }),
    cardSurchargePct: t(z.number().nonnegative(), {
      es: [
        'Recargo con tarjeta (%)',
        'Recargo por pagar con tarjeta, en porcentaje: 0 o más.',
      ],
      en: 'Card surcharge in percent, 0 or more.',
    }),
    healthDisclaimer: text({
      es: [
        'Aviso de salud',
        'Aviso de salud que se muestra junto a los productos.',
      ],
      en: 'Health notice shown with the products.',
    }),
    mapEmbedUrl: httpsUrl({
      es: [
        'Enlace del mapa',
        'Enlace para incrustar el mapa: el src del iframe del mapa (solo https).',
      ],
      en: 'Map embed link: the src of the map iframe.',
    }),
    reviewUrl: optionalHttpsUrl({
      es: [
        'Enlace para dejar una reseña',
        'Enlace donde los clientes dejan una reseña en Google (el del código QR y el del mensaje de seguimiento). Opcional: por ahora nada en el sitio lo muestra. Déjalo vacío si no lo tienes.',
      ],
      en: 'Link where customers leave a Google review (the one the QR code and the follow-up message point to). Optional: nothing on the site shows it yet. Leave empty if unknown.',
    }),
  });
};

const whatsappSchema = ({ t, kind, text }: Kit) =>
  z.object({
    kind: kind('whatsapp'),
    phone: t(phoneSchema, {
      es: [
        'Número de WhatsApp (solo dígitos, con código de país)',
        'El número de WhatsApp de la tienda: solo dígitos, con el código de país primero, de 8 a 15 dígitos. Todos los enlaces de WhatsApp se arman con él.',
      ],
      en: "The store's WhatsApp number: digits only, country code first, 8 to 15 digits. Every WhatsApp link is built from it.",
    }),
    header: text({
      es: [
        'Saludo',
        'Primera línea del mensaje del pedido. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
      ],
      en: 'First line of the order message. Placeholder: {store}, the store name.',
    }),
    /** May be empty: the message then has no reference line. */
    orderRefTemplate: t(z.string(), {
      es: [
        'Línea del pedido',
        'Línea tras el saludo en un pedido del carrito, con su referencia. Conserva {ref}: el sitio lo reemplaza por la referencia del pedido. Puede quedar vacía: el mensaje no lleva línea de referencia.',
      ],
      en: 'Line after the header of a cart order, with its reference. Placeholder: {ref}. May be empty: the message then has no reference line.',
    }),
    orderStatusTemplate: text({
      es: [
        'Mensaje de consulta de pedido',
        'Primera línea del mensaje que pregunta por un pedido anterior; dice que no es un pedido nuevo. Conserva {store} (el nombre de la tienda), {ref} (la referencia del pedido), {date} (dd/MM) y {time} (HH:mm): el día y la hora en que se envió.',
      ],
      en: 'First line of the message that asks about a past order, which says it is not a new one. Placeholders: {store}, the store name, {ref}, the order reference, {date} (dd/MM) and {time} (HH:mm), when the order was sent.',
    }),
    /** May be empty: the message then goes straight from the first line to the items. */
    orderStatusDetailHeading: t(z.string(), {
      es: [
        'Encabezado del detalle',
        'Línea sobre los productos en el mensaje que pregunta por un pedido anterior, con una línea en blanco arriba. Puede quedar vacía: los productos siguen a la primera línea.',
      ],
      en: 'Line above the items in the message that asks about a past order, with one blank line above it. May be empty: the items then follow the first line.',
    }),
    greetingTemplate: text({
      es: [
        'Saludo del botón de inicio',
        'Texto con el que abre el botón de WhatsApp de la página de inicio. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
      ],
      en: 'Opening text of the WhatsApp button on the home page. Placeholder: {store}, the store name.',
    }),
    lineTemplate: text({
      es: [
        'Línea de producto',
        'Una línea por producto del pedido. Empieza con "- " (un elemento de lista en WhatsApp) y termina con el código. Conserva {qty}, {title}, {variant}, {sku}, {unitPrice} y {lineTotal}: el sitio los rellena.',
      ],
      en: 'One line per item of the order. Starts with "- " (a list item in WhatsApp) and ends with the code. Placeholders: {qty} {title} {variant} {sku} {unitPrice} {lineTotal}.',
    }),
    lineTemplateNoVariant: text({
      es: [
        'Línea de producto sin variante',
        'Igual que la línea de producto, para productos sin variantes (sin {variant}). Conserva {qty}, {title}, {sku}, {unitPrice} y {lineTotal}.',
      ],
      en: 'Same as the item line, for products without variants (no {variant}).',
    }),
    totalTemplate: text({
      es: [
        'Línea del total',
        'Línea del total del pedido. Conserva {total}: el sitio lo reemplaza por el total.',
      ],
      en: 'Total line of the order. Placeholder: {total}.',
    }),
    shippingFreeNote: text({
      es: [
        'Envío gratis',
        'Línea de envío cuando el subtotal llega al mínimo de envío gratis. Conserva {threshold}: el sitio lo reemplaza por ese monto.',
      ],
      en: 'Shipping line when the subtotal reaches the free-shipping threshold. Placeholder: {threshold}.',
    }),
    shippingPendingNote: text({
      es: [
        'Envío pendiente',
        'Línea de envío cuando el subtotal no llega al mínimo de envío gratis.',
      ],
      en: 'Shipping line below the threshold.',
    }),
    contactTemplate: text({
      es: [
        'Mensaje de contacto',
        'Mensaje del formulario de contacto. Conserva {store}, {name}, {phone} y {message}: el sitio los rellena.',
      ],
      en: 'Message from the contact form. Placeholders: {store} {name} {phone} {message}.',
    }),
    offersTemplate: text({
      es: [
        'Mensaje de ofertas',
        'Mensaje para recibir ofertas. Conserva {store} (el nombre de la tienda) y {phone} (el número que escribió el cliente).',
      ],
      en: 'Message to receive offers. Placeholders: {store}, the store name, and {phone} (the number the buyer typed).',
    }),
    /** May be empty: the message then ends with the total. */
    footer: t(z.string(), {
      es: [
        'Despedida',
        'Última línea del mensaje del pedido. Puede quedar vacía.',
      ],
      en: 'Last line of the order message. May be empty.',
    }),
    missingPhoneMessage: text({
      es: [
        'Aviso sin número',
        'Error que se muestra en lugar del enlace de pago cuando no hay número de WhatsApp.',
      ],
      en: 'Error shown in place of the checkout link when no number is set.',
    }),
  });

const siteSchema = ({ kind, text, verificationToken }: Kit) =>
  z.object({
    kind: kind('site'),
    name: text({
      es: [
        'Nombre de la tienda',
        'Nombre de la tienda, escrito una sola vez aquí. Los demás textos lo nombran con {store}; el pie de página lo muestra como texto del logo.',
      ],
      en: 'Store name, written once here. Other copy names it with the placeholder {store}; the footer shows it as the logo text.',
    }),
    defaultTitle: text({
      es: [
        'Título por defecto',
        'Título de la pestaña del navegador para las páginas que no definen uno. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
      ],
      en: 'Browser-tab title of pages that set none. Placeholder: {store}.',
    }),
    defaultDescription: text({
      es: [
        'Descripción por defecto',
        'Texto de búsqueda y de vista previa al compartir, para las páginas que no definen uno.',
      ],
      en: 'Search and share text of pages that set none.',
    }),
    shareImageAlt: text({
      es: [
        'Texto alternativo de la imagen para compartir',
        'Describe la imagen que se usa por defecto al compartir, para lectores de pantalla y vistas previas de enlaces.',
      ],
      en: 'Text that describes the default share image, for screen readers and link previews.',
    }),
    newTabHint: text({
      es: [
        'Aviso de pestaña nueva',
        'Aviso, con sus paréntesis, que oyen los lectores de pantalla tras el texto de un enlace que se abre en una pestaña nueva. No se ve en la página.',
      ],
      en: 'Hint, with its parentheses, that screen readers hear after the text of a link that opens in a new tab. It is not shown on the page.',
    }),
    googleSiteVerification: verificationToken({
      es: [
        'Verificación de Google Search Console',
        'Verificación de Google Search Console: solo el código (el contenido de la etiqueta google-site-verification), no la etiqueta entera. Opcional: déjalo vacío si el sitio se verifica por DNS.',
      ],
      en: 'Google Search Console verification: only the token (the content of the google-site-verification tag), not the whole tag. Optional: leave empty if the site is verified through DNS.',
    }),
    bingSiteVerification: verificationToken({
      es: [
        'Verificación de Bing Webmaster Tools',
        'Verificación de Bing Webmaster Tools: solo el código (el contenido de la etiqueta msvalidate.01), no la etiqueta entera. Opcional: déjalo vacío si el sitio se verifica de otra forma.',
      ],
      en: 'Bing Webmaster Tools verification: only the token (the content of the msvalidate.01 tag), not the whole tag. Optional: leave empty if the site is verified another way.',
    }),
  });

const announcementSchema = ({ t, kind, text }: Kit) =>
  z.object({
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

const headerSchema = ({ t, kind, text }: Kit) =>
  z.object({
    kind: kind('header'),
    nav: t(
      z.object({
        home: text({
          es: ['Menú: Inicio', 'Texto del enlace de inicio.'],
          en: 'Label of the home link.',
        }),
        shop: text({
          es: ['Menú: Tienda', 'Texto del enlace de la tienda.'],
          en: 'Label of the shop link.',
        }),
        combos: text({
          es: ['Menú: Combos', 'Texto del enlace de los combos.'],
          en: 'Label of the combos link.',
        }),
        about: text({
          es: ['Menú: Nosotros', 'Texto del enlace de Nosotros.'],
          en: 'Label of the about link.',
        }),
        contact: text({
          es: ['Menú: Contacto', 'Texto del enlace de contacto.'],
          en: 'Label of the contact link.',
        }),
      }),
      {
        es: [
          'Menú principal',
          'Textos del menú principal, en el orden en que se muestran.',
        ],
        en: 'Labels of the main menu, in the order they show.',
      },
    ),
    whatsappLabel: text({
      es: ['Botón de WhatsApp', 'Texto del botón de WhatsApp del encabezado.'],
      en: 'Label of the WhatsApp button.',
    }),
    skipLabel: text({
      es: [
        'Enlace: saltar al contenido',
        'Texto del enlace que salta el encabezado y va al contenido de la página; solo se ve cuando recibe el foco del teclado.',
      ],
      en: 'Label of the link that jumps past the header to the page content; it shows only when it has keyboard focus.',
    }),
    aria: t(
      z.object({
        logo: text({
          es: [
            'Accesible: logo',
            'Nombre del enlace del logo para lectores de pantalla. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
          ],
          en: 'Screen-reader name of the logo link. Placeholder: {store}.',
        }),
        nav: text({
          es: [
            'Accesible: menú principal',
            'Nombre del menú principal para lectores de pantalla.',
          ],
          en: 'Screen-reader name of the main menu.',
        }),
        cart: text({
          es: [
            'Accesible: carrito',
            'Nombre del botón del carrito para lectores de pantalla.',
          ],
          en: 'Screen-reader name of the cart button.',
        }),
        menu: text({
          es: [
            'Accesible: menú',
            'Nombre del botón de menú en pantallas pequeñas, para lectores de pantalla.',
          ],
          en: 'Screen-reader name of the menu button on small screens.',
        }),
      }),
      {
        es: [
          'Nombres accesibles',
          'Nombres de los controles del encabezado para lectores de pantalla.',
        ],
        en: 'Screen-reader names of the header controls.',
      },
    ),
    theme: t(
      z.object({
        toLight: text({
          es: [
            'Accesible: modo claro',
            'Nombre del botón de tema para lectores de pantalla mientras la página está oscura.',
          ],
          en: 'Screen-reader name of the theme button while the page is dark.',
        }),
        toDark: text({
          es: [
            'Accesible: modo oscuro',
            'Nombre del botón de tema para lectores de pantalla mientras la página está clara.',
          ],
          en: 'Screen-reader name of the theme button while the page is light.',
        }),
      }),
      {
        es: [
          'Tema claro y oscuro',
          'Nombres del botón de tema claro y oscuro para lectores de pantalla.',
        ],
        en: 'Screen-reader names of the light and dark theme button.',
      },
    ),
  });

const footerSchema = ({ t, kind, text }: Kit) =>
  z.object({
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
    legalLine: text({
      es: [
        'Línea legal',
        'Línea legal al pie. Conserva {year} (el año) y {store} (el nombre de la tienda): el sitio los rellena.',
      ],
      en: 'Legal line at the bottom. Placeholders: {year}, {store}.',
    }),
  });

const navDrawerSchema = ({ kind, text }: Kit) =>
  z.object({
    kind: kind('nav-drawer'),
    ariaDrawer: text({
      es: [
        'Accesible: menú',
        'Nombre del panel del menú para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the menu panel.',
    }),
    ariaNav: text({
      es: [
        'Accesible: navegación',
        'Nombre de los enlaces del menú para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the menu links.',
    }),
    ariaClose: text({
      es: [
        'Accesible: cerrar',
        'Nombre del botón de cerrar el menú para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the close button.',
    }),
    cartLabel: text({
      es: ['Botón: carrito', 'Texto del botón del menú que abre el carrito.'],
      en: 'Label of the menu button that opens the cart.',
    }),
  });

const cartSchema = ({ t, kind, text }: Kit) =>
  z.object({
    kind: kind('cart'),
    title: text({
      es: ['Título del carrito', 'Título del panel del carrito.'],
      en: 'Heading of the cart drawer.',
    }),
    ariaDrawer: text({
      es: [
        'Accesible: carrito',
        'Nombre del panel del carrito para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the cart drawer.',
    }),
    clearLabel: text({
      es: ['Vaciar', 'Texto del botón que vacía el carrito.'],
      en: 'Label of the button that empties the cart.',
    }),
    ariaClear: text({
      es: [
        'Accesible: vaciar',
        'Nombre del botón de vaciar el carrito para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the empty-cart button.',
    }),
    ariaClose: text({
      es: [
        'Accesible: cerrar el carrito',
        'Nombre del botón de cerrar el carrito para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the close button.',
    }),
    ariaRemove: text({
      es: [
        'Accesible: quitar',
        'Nombre del botón de quitar una línea, para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
      ],
      en: 'Screen-reader name of the remove button of a line. Placeholder: {title}.',
    }),
    ariaDecrease: text({
      es: [
        'Accesible: restar',
        'Nombre del botón menos de una línea, para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the minus button of a line.',
    }),
    ariaIncrease: text({
      es: [
        'Accesible: sumar',
        'Nombre del botón más de una línea, para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the plus button of a line.',
    }),
    emptyLine1: text({
      es: ['Carrito vacío (línea 1)', 'Primera línea del carrito vacío.'],
      en: 'First line of an empty cart.',
    }),
    emptyLine2: text({
      es: [
        'Carrito vacío (línea 2)',
        'Segunda línea del carrito vacío. Conserva {threshold}: el sitio lo reemplaza por el mínimo de envío gratis.',
      ],
      en: 'Second line of an empty cart. Placeholder: {threshold}.',
    }),
    freeShippingDone: text({
      es: [
        'Envío gratis (barra)',
        'Barra de envío gratis cuando el subtotal llega al mínimo.',
      ],
      en: 'Free-shipping bar once the subtotal reaches the threshold.',
    }),
    freeShippingRemaining: text({
      es: [
        'Faltan para envío gratis',
        'Barra de envío gratis cuando el subtotal no llega al mínimo; debe ser corta, porque en el teléfono comparte una línea con la barra. Conserva {remaining}: el sitio lo reemplaza por el dinero que falta.',
      ],
      en: 'Free-shipping bar below the threshold, short enough to share one line with the bar on a phone. Placeholder: {remaining}, the money still missing.',
    }),
    unitPriceLabel: text({
      es: [
        'Precio por unidad',
        'Precio de una unidad, que se muestra tras el nombre de una línea con dos o más unidades, y solo cuando cabe en la última línea del nombre. Conserva {price}: el sitio lo reemplaza por el precio, p. ej. $24.99.',
      ],
      en: "Price of one unit, shown after the name of a line with two or more units, and only when it fits on the name's last line. Placeholder: {price}, for example $24.99.",
    }),
    showSubtotal: t(z.boolean(), {
      es: [
        'Mostrar subtotal',
        'Muestra la fila Subtotal sobre Envío y Total. Apagado por defecto: el envío no se suma, así que el Total es el mismo monto.',
      ],
      en: 'Show the Subtotal row above Shipping and Total. Off by default: shipping is not added, so the Total is the same amount.',
    }),
    showPaymentNote: t(z.boolean(), {
      es: [
        'Mostrar nota de pago',
        'Muestra la nota de pago justo bajo el Total (no en la pantalla de pedido enviado).',
      ],
      en: 'Show the payment note right under the Total (not on the sent screen).',
    }),
    subtotalLabel: text({
      es: ['Subtotal', 'Texto de la fila del subtotal.'],
      en: 'Label of the subtotal.',
    }),
    shippingLabel: text({
      es: ['Envío', 'Texto de la fila del envío.'],
      en: 'Label of the shipping row.',
    }),
    shippingFreeValue: text({
      es: [
        'Envío: gratis',
        'Valor de la fila del envío cuando el subtotal llega al mínimo.',
      ],
      en: 'Shipping value from the threshold on.',
    }),
    shippingPendingValue: text({
      es: [
        'Envío: pendiente',
        'Valor de la fila del envío cuando el subtotal no llega al mínimo.',
      ],
      en: 'Shipping value below the threshold.',
    }),
    totalLabel: text({
      es: ['Total', 'Texto de la fila del total.'],
      en: 'Label of the total.',
    }),
    checkoutLabel: text({
      es: [
        'Botón finalizar compra',
        'Texto del botón de finalizar la compra (WhatsApp).',
      ],
      en: 'Label of the checkout button (WhatsApp).',
    }),
    continueLabel: text({
      es: [
        'Seguir comprando',
        'Texto del botón que cierra el carrito para seguir comprando.',
      ],
      en: 'Label of the button that closes the cart and keeps shopping.',
    }),
    paymentNote: text({
      es: [
        'Nota de pago',
        'Nota de pago bajo el Total, en letra pequeña. Se muestra cuando "Mostrar nota de pago" está encendido. Conserva {surcharge}: el sitio lo reemplaza por el recargo con tarjeta, en porcentaje.',
      ],
      en: 'Payment note under the Total, in small print. Shown when showPaymentNote is on. Placeholder: {surcharge}, the card surcharge in percent.',
    }),
    checkoutPreparing: text({
      es: [
        'Preparando pago',
        'Texto del botón mientras carga un pago externo.',
      ],
      en: 'Button text while a hosted checkout loads.',
    }),
    checkoutFailedPrefix: text({
      es: [
        'Prefijo de error',
        'Texto que va antes del error cuando falla el pago.',
      ],
      en: 'Text before the error when the checkout fails.',
    }),
    checkoutUnavailable: text({
      es: ['Sin checkout', 'Mensaje cuando no hay un pago conectado.'],
      en: 'Message when no checkout is connected.',
    }),
    sentTitle: text({
      es: [
        'Pedido enviado: título',
        'Título del carrito una vez que el pedido se envió por WhatsApp.',
      ],
      en: 'Title shown in the cart once the order has been sent to WhatsApp.',
    }),
    sentSummaryMore: text({
      es: [
        'Pedido enviado: y N más',
        'Línea bajo las tres primeras del resumen del pedido enviado, cuando el pedido tiene más líneas. Conserva {count}: el sitio lo reemplaza por cuántas líneas no se listan.',
      ],
      en: 'Line under the first three lines of the sent order summary when the order has more lines. Placeholder: {count}, how many lines are not listed.',
    }),
    sentBody: text({
      es: [
        'Pedido enviado: texto',
        'Texto bajo el resumen del pedido, una vez enviado por WhatsApp.',
      ],
      en: 'Text under the order summary once the order has been sent to WhatsApp.',
    }),
    sentReopenLabel: text({
      es: [
        'Abrir WhatsApp de nuevo',
        'Texto del botón que abre WhatsApp otra vez con el mismo mensaje del pedido.',
      ],
      en: 'Label of the button that opens WhatsApp again with the same order message.',
    }),
    sentRestoreLabel: text({
      es: [
        'Recuperar mi carrito',
        'Texto del enlace pequeño que devuelve el pedido enviado al carrito.',
      ],
      en: 'Label of the small link that puts the sent order back in the cart.',
    }),
    ordersHeading: text({
      es: [
        'Pedidos anteriores',
        'Título pequeño sobre la tabla de pedidos anteriores bajo los botones del carrito (los tres más nuevos, cada uno 24 horas; en la pantalla de enviado no aparece el pedido que se acaba de enviar).',
      ],
      en: 'Small heading above the table of earlier orders under the cart buttons (the newest three, each kept 24 hours; on the sent screen the order just sent is not listed).',
    }),
    orderStatusLabel: text({
      es: [
        'Consultar pedido',
        'Texto del enlace de cada fila de pedidos anteriores: abre WhatsApp con un mensaje que pregunta por ese pedido.',
      ],
      en: 'Label of the link on each row of the earlier orders that opens WhatsApp with a message asking about that order.',
    }),
    ariaOrderStatus: text({
      es: [
        'Consultar pedido por WhatsApp',
        'Nombre del enlace de cada fila de pedido para lectores de pantalla. Conserva {ref}: el sitio lo reemplaza por la referencia del pedido.',
      ],
      en: 'Accessible name of each order-row link. Placeholder: {ref}, the order reference.',
    }),
    moreOrdersLabel: text({
      es: [
        'Ver más pedidos',
        'Botón que lista las filas ocultas de pedidos anteriores. Conserva {count}: el sitio lo reemplaza por cuántas hay.',
      ],
      en: 'Button that lists the rows of the earlier orders that are hidden. Placeholder: {count}, how many there are.',
    }),
    fewerOrdersLabel: text({
      es: ['Ver menos pedidos', 'Botón que vuelve a ocultar esas filas.'],
      en: 'Button that hides those rows again.',
    }),
  });

const productCardSchema = ({ t, kind, text, plural }: Kit) =>
  z.object({
    kind: kind('product-card'),
    addLabel: text({
      es: [
        'Texto de agregar',
        'Texto visible del botón de agregar rápido de una tarjeta, antes del ícono de más. Ej.: "Agregar". Una tarjeta agotada muestra en su lugar el texto de la insignia de agotado.',
      ],
      en: 'Visible text of the quick-add button on a card, before the plus icon, e.g. "Agregar". A sold-out card shows the sold-out badge text instead.',
    }),
    chooseLabel: text({
      es: [
        'Texto de elegir',
        'Texto visible del enlace a un producto con opciones, antes del ícono de flecha. Ej.: "Ver".',
      ],
      en: 'Visible text of the link to a product with choices, before the arrow icon, e.g. "Ver".',
    }),
    ariaAdd: text({
      es: [
        'Accesible: agregar',
        'Nombre del botón de agregar para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
      ],
      en: 'Screen-reader name of the add button. Placeholder: {title}.',
    }),
    ariaChoose: text({
      es: [
        'Accesible: elegir opciones',
        'Nombre del enlace a un producto con opciones (abre la página del producto) para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
      ],
      en: 'Screen-reader name of the link to a product with choices (it opens the product page). Placeholder: {title}.',
    }),
    ariaSoldOut: text({
      es: [
        'Accesible: agotado',
        'Nombre de un producto agotado para lectores de pantalla. Conserva {title}: el sitio lo reemplaza por el nombre del producto.',
      ],
      en: 'Screen-reader name of a sold-out product. Placeholder: {title}.',
    }),
    fromLabel: text({
      es: [
        'Precio desde',
        'Palabra antes del precio cuando las opciones cuestan más que el precio más bajo. Ej.: "Desde".',
      ],
      en: 'Word before the price when the options cost more than the lowest price, e.g. "Desde".',
    }),
    badges: t(
      z.object({
        combo: text({
          es: ['Insignia: combo', 'Insignia de un combo.'],
          en: 'Badge of a combo.',
        }),
        oferta: text({
          es: ['Insignia: oferta', 'Insignia de un producto en oferta.'],
          en: 'Badge of a product on offer.',
        }),
        envio: text({
          es: [
            'Insignia: envío gratis',
            'Insignia de un producto con envío gratis.',
          ],
          en: 'Badge of a product with free shipping.',
        }),
        agotado: text({
          es: ['Insignia: agotado', 'Insignia de un producto agotado.'],
          en: 'Badge of a sold-out product.',
        }),
      }),
      {
        es: [
          'Insignias',
          'Textos de las insignias sobre la foto del producto.',
        ],
        en: 'Labels of the badges on the product photo.',
      },
    ),
    counts: t(
      z.object({
        flavor: plural({
          es: ['Conteo de sabores', 'Cantidad de sabores. Ej.: "{n} sabores".'],
          en: 'Number of flavors, e.g. "{n} sabores".',
        }),
        option: plural({
          es: [
            'Conteo de opciones',
            'Cantidad de opciones. Ej.: "{n} opciones".',
          ],
          en: 'Number of options, e.g. "{n} opciones".',
        }),
        product: plural({
          es: [
            'Conteo de productos',
            'Cantidad de productos: el contenido de un combo y el conteo de un cuadro de categoría. Ej.: "{n} productos".',
          ],
          en: 'Number of products: the contents of a combo, and the count on a category tile, e.g. "{n} productos".',
        }),
      }),
      {
        es: [
          'Conteos',
          'Conteos de la línea bajo el nombre de un producto y de los cuadros de categoría. Conserva {n}: el sitio lo reemplaza por el número.',
        ],
        en: 'Counts in the line under a product name and on the category tiles. {n} becomes the number.',
      },
    ),
  });

const searchSchema = ({ t, kind, text, plural }: Kit) =>
  z.object({
    kind: kind('search'),
    openLabel: text({
      es: [
        'Accesible: abrir búsqueda',
        'Nombre del botón del encabezado que abre la búsqueda, para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the header button that opens the search.',
    }),
    closeLabel: text({
      es: [
        'Accesible: cerrar búsqueda',
        'Nombre del botón que cierra la búsqueda, para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the button that closes the search.',
    }),
    inputLabel: text({
      es: [
        'Campo de búsqueda',
        'Etiqueta del campo de búsqueda. La leen los lectores de pantalla; puede estar oculta a la vista.',
      ],
      en: 'Label of the search field. Screen readers read it; it may be hidden on screen.',
    }),
    placeholder: text({
      es: [
        'Texto del campo',
        'Texto de ayuda dentro del campo de búsqueda vacío.',
      ],
      en: 'Hint text inside the empty search field.',
    }),
    escHint: text({
      es: [
        'Atajo para cerrar',
        'Pista de la tecla que cierra la búsqueda, en el campo. Ej.: "Esc".',
      ],
      en: 'Key hint on the search field that closes it, e.g. "Esc".',
    }),
    clearLabel: text({
      es: [
        'Accesible: borrar búsqueda',
        'Nombre del botón que vacía el campo, para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the button that empties the field.',
    }),
    resultsLabel: text({
      es: [
        'Accesible: resultados',
        'Nombre de la lista de resultados para lectores de pantalla.',
      ],
      en: 'Screen-reader name of the list of results.',
    }),
    popularLabel: text({
      es: [
        'Título: populares',
        'Título de los términos populares, visible mientras el campo está vacío.',
      ],
      en: 'Heading of the popular terms, shown while the field is empty.',
    }),
    categoriesLabel: text({
      es: [
        'Título: categorías',
        'Título de los enlaces a categorías, visible mientras el campo está vacío.',
      ],
      en: 'Heading of the category links, shown while the field is empty.',
    }),
    popular: t(z.array(z.string().trim().min(1)).min(0).max(8), {
      es: [
        'Términos populares',
        'Términos de búsqueda populares, que se muestran como botones mientras el campo está vacío: de 0 a 8, cada uno un texto no vacío, p. ej. "proteína".',
      ],
      en: 'Popular search terms, shown as buttons while the field is empty: 0 to 8, each a non-empty text, e.g. "proteína".',
    }),
    emptyText: text({
      es: [
        'Sin resultados',
        'Mensaje cuando ningún producto coincide. Conserva {q}: el sitio lo reemplaza por lo que escribió el cliente.',
      ],
      en: 'Message when no product matches. Placeholder: {q}, the text the buyer typed.',
    }),
    resultCount: plural({
      es: [
        'Conteo de resultados',
        'Conteo de resultados en el título de los resultados. Ej.: "{n} resultados".',
      ],
      en: 'Result count in the heading of the results, e.g. "{n} resultados".',
    }),
    viewAllLabel: text({
      es: [
        'Enlace: ver todos',
        'Enlace bajo los resultados hacia la lista completa. Conserva {n}: el sitio lo reemplaza por la cantidad de resultados.',
      ],
      en: 'Link under the results to the full list. Placeholder: {n}, the number of results.',
    }),
    minCharsHint: text({
      es: [
        'Pista: escribe más letras',
        'Pista que se muestra mientras hay menos letras que el mínimo. Conserva {min}: el sitio lo reemplaza por el mínimo.',
      ],
      en: 'Hint shown while fewer letters than the minimum are typed. Placeholder: {min}, the minimum.',
    }),
  });

const analyticsSchema = ({ t, kind, serviceId }: Kit) =>
  z.object({
    kind: kind('analytics'),
    ga4Id: serviceId(GA4_ID_PATTERN, {
      es: [
        'ID de Google Analytics 4',
        'ID de medición de Google Analytics 4, como G-ABC123XYZ9. Déjalo vacío para mantener Google Analytics apagado.',
      ],
      en: 'Google Analytics 4 measurement ID, like G-ABC123XYZ9. Leave empty to keep Google Analytics off.',
    }),
    metaPixelId: serviceId(META_PIXEL_ID_PATTERN, {
      es: [
        'ID del Pixel de Meta',
        'ID del Pixel de Meta: solo dígitos. Déjalo vacío para mantener el Pixel de Meta apagado.',
      ],
      en: 'Meta Pixel ID: digits only. Leave empty to keep the Meta Pixel off.',
    }),
    tiktokPixelId: serviceId(TIKTOK_PIXEL_ID_PATTERN, {
      es: [
        'ID del Pixel de TikTok',
        'ID del Pixel de TikTok: letras mayúsculas y dígitos. Déjalo vacío para mantener el Pixel de TikTok apagado.',
      ],
      en: 'TikTok Pixel ID: capital letters and digits. Leave empty to keep the TikTok Pixel off.',
    }),
    consentRequired: t(z.boolean().default(false), {
      es: [
        'Pedir consentimiento',
        'Encendido: ningún servicio carga y no se envía ningún evento hasta que el visitante dé su consentimiento. Aún no hay aviso de consentimiento: déjalo apagado hasta que exista. Solo se mide en una versión de producción con ANALYTICS=on, sea cual sea este ajuste.',
      ],
      en: 'When on, no service loads and no event is sent until the visitor gives consent. There is no consent banner yet, so leave it off until one exists. Measuring only happens in a production build that has ANALYTICS=on, whatever is set here.',
    }),
  });

/** Every settings group, in the language given. A file whose `kind` is not one of these is refused. */
export function settingsSchema(language: Language = DEFAULT_LANGUAGE) {
  const kit = fieldKit(language);
  return z.discriminatedUnion('kind', [
    storeSchema(kit),
    whatsappSchema(kit),
    siteSchema(kit),
    announcementSchema(kit),
    headerSchema(kit),
    footerSchema(kit),
    navDrawerSchema(kit),
    cartSchema(kit),
    productCardSchema(kit),
    searchSchema(kit),
    analyticsSchema(kit),
  ]);
}

/** One settings file, as the collection holds it: any of the groups above. */
type SettingsData = z.infer<ReturnType<typeof settingsSchema>>;

/** The name of a settings group: the file name without its extension. */
export type SettingsKind = SettingsData['kind'];

/** The parsed settings of one group, `kind` included. */
export type Settings<K extends SettingsKind> = Extract<
  SettingsData,
  { kind: K }
>;

/** The WhatsApp settings without their `kind`, as the checkout code takes them. */
export type WhatsAppSettings = Omit<Settings<'whatsapp'>, 'kind'>;
