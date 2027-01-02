/** The `whatsapp` settings group: src/content/settings/whatsapp.yaml. */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { message, requiredError } from '../../content-messages';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { WHATSAPP_TEMPLATE_PLACEHOLDERS } from '../../placeholders';
import { emptyOr, fieldKit } from '../shared';

/**
 * Digits only, country code first. 8 to 15 digits is the E.164 range, so 15 is the top. No country code starts
 * with 0: a local number such as 0986424406 would break every WhatsApp link. Empty is refused here too: a
 * field that may be empty wraps this schema in emptyOr (../shared.ts), which lets the empty string through.
 */
export const phoneSchema = (language: Language) =>
  z
    .string(requiredError(language))
    .min(1, { ...requiredError(language), abort: true })
    .regex(/^[1-9]\d{7,14}$/, message('phoneFormat', language));

/**
 * The placeholders of one message: the store name, which every text gets when the settings are read,
 * and the ones its builder fills.
 */
function tokensOf(key: string): readonly string[] {
  const lists = new Map<string, readonly string[]>(
    Object.entries(WHATSAPP_TEMPLATE_PLACEHOLDERS),
  );
  return [...new Set(['store', ...(lists.get(key) ?? [])])];
}

export const whatsappSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, string, text } = fieldKit(language);
  return z.object({
    kind: kind('whatsapp'),
    phone: t(emptyOr(phoneSchema(language)).optional(), {
      es: [
        'Número de WhatsApp (opcional)',
        'Déjalo vacío para usar el teléfono de la tienda. Si lo llenas: solo dígitos, con el código de país primero (593…, no 09…), de 8 a 15 dígitos. Todos los enlaces de WhatsApp se arman con él.',
      ],
      en: "Leave empty to use the store's phone. If set: digits only, country code first (593…, not 09…), 8 to 15 digits. Every WhatsApp link is built from it.",
    }),
    testPhone: t(emptyOr(phoneSchema(language)).optional(), {
      es: [
        'Número de prueba',
        'Los pedidos enviados desde el CMS y desde el sitio de pruebas van a este número y no al de la tienda. Para probar con el número de la tienda, escríbelo aquí también. Vacío: van a un número de prueba fijo. Solo dígitos, con el código de país primero (593…), de 8 a 15 dígitos.',
      ],
      en: "Orders sent from the CMS and from the test site go to this number and not to the store's. To try with the store's own number, write it here too. Empty: they go to a fixed test number. Digits only, country code first (593…), 8 to 15 digits.",
    }),
    header: text(
      {
        es: [
          'Saludo',
          'Primera línea del mensaje del pedido. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
        ],
        en: 'First line of the order message. Placeholder: {store}, the store name.',
      },
      tokensOf('header'),
    ),
    /** May be empty: the message then has no reference line. */
    orderRefTemplate: t(
      string(tokensOf('orderRefTemplate')).default(
        TEXT_DEFAULTS.settings.whatsapp.orderRefTemplate,
      ),
      {
        es: [
          'Línea del pedido',
          'Línea tras el saludo en un pedido del carrito, con su referencia. Conserva {ref}: el sitio lo reemplaza por la referencia del pedido. Puede quedar vacía: el mensaje no lleva línea de referencia.',
        ],
        en: 'Line after the header of a cart order, with its reference. Placeholder: {ref}. May be empty: the message then has no reference line.',
      },
    ),
    orderStatusTemplate: text(
      {
        es: [
          'Mensaje de consulta de pedido',
          'Primera línea del mensaje que pregunta por un pedido anterior; dice que no es un pedido nuevo. Conserva {store} (el nombre de la tienda), {ref} (la referencia del pedido), {date} (dd/MM) y {time} (HH:mm): el día y la hora en que se envió.',
        ],
        en: 'First line of the message that asks about a past order, which says it is not a new one. Placeholders: {store}, the store name, {ref}, the order reference, {date} (dd/MM) and {time} (HH:mm), when the order was sent.',
      },
      tokensOf('orderStatusTemplate'),
    ),
    /** May be empty: the message then goes straight from the first line to the items. */
    orderStatusDetailHeading: t(string(tokensOf('orderStatusDetailHeading')), {
      es: [
        'Encabezado del detalle',
        'Línea sobre los productos en el mensaje que pregunta por un pedido anterior, con una línea en blanco arriba. Puede quedar vacía: los productos siguen a la primera línea.',
      ],
      en: 'Line above the items in the message that asks about a past order, with one blank line above it. May be empty: the items then follow the first line.',
    }),
    greetingTemplate: text(
      {
        es: [
          'Saludo del botón de inicio',
          'Texto con el que abre el botón de WhatsApp de la página de inicio. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
        ],
        en: 'Opening text of the WhatsApp button on the home page. Placeholder: {store}, the store name.',
      },
      tokensOf('greetingTemplate'),
    ),
    lineTemplate: text(
      {
        es: [
          'Línea de producto',
          'Una línea por producto del pedido. Empieza con "- " (un elemento de lista en WhatsApp) y termina con el código. Conserva {qty}, {title}, {variant}, {sku}, {unitPrice} y {lineTotal}: el sitio los rellena.',
        ],
        en: 'One line per item of the order. Starts with "- " (a list item in WhatsApp) and ends with the code. Placeholders: {qty} {title} {variant} {sku} {unitPrice} {lineTotal}.',
      },
      tokensOf('lineTemplate'),
      TEXT_DEFAULTS.settings.whatsapp.lineTemplate,
    ),
    lineTemplateNoVariant: text(
      {
        es: [
          'Línea de producto sin variante',
          'Igual que la línea de producto, para productos sin variantes (sin {variant}). Conserva {qty}, {title}, {sku}, {unitPrice} y {lineTotal}.',
        ],
        en: 'Same as the item line, for products without variants (no {variant}).',
      },
      tokensOf('lineTemplateNoVariant'),
      TEXT_DEFAULTS.settings.whatsapp.lineTemplateNoVariant,
    ),
    totalTemplate: text(
      {
        es: [
          'Línea del total',
          'Línea del total del pedido. Conserva {total}: el sitio lo reemplaza por el total.',
        ],
        en: 'Total line of the order. Placeholder: {total}.',
      },
      tokensOf('totalTemplate'),
      TEXT_DEFAULTS.settings.whatsapp.totalTemplate,
    ),
    shippingFreeNote: text(
      {
        es: [
          'Envío gratis',
          'Línea de envío cuando el subtotal llega al mínimo de envío gratis. Conserva {threshold}: el sitio lo reemplaza por ese monto.',
        ],
        en: 'Shipping line when the subtotal reaches the free-shipping threshold. Placeholder: {threshold}.',
      },
      tokensOf('shippingFreeNote'),
    ),
    shippingPendingNote: text(
      {
        es: [
          'Envío pendiente',
          'Línea de envío cuando el subtotal no llega al mínimo de envío gratis, y siempre si la tienda no tiene envío gratis ("Envío gratis desde" vacío).',
        ],
        en: 'Shipping line below the threshold, and always when the store has no free shipping.',
      },
      tokensOf('shippingPendingNote'),
    ),
    contactTemplate: text(
      {
        es: [
          'Mensaje de contacto',
          'Mensaje del formulario de contacto cuando la persona escribe su nombre. Conserva {store}, {name} y {message}: el sitio los rellena.',
        ],
        en: 'Message from the contact form when the person types a name. Placeholders: {store} {name} {message}.',
      },
      tokensOf('contactTemplate'),
    ),
    contactTemplateNoName: text(
      {
        es: [
          'Mensaje de contacto sin nombre',
          'Mensaje del formulario de contacto cuando la persona deja el nombre vacío. Conserva {store} y {message}.',
        ],
        en: 'Message from the contact form when the name is left empty. Placeholders: {store} {message}.',
      },
      tokensOf('contactTemplateNoName'),
    ),
    offersTemplate: text(
      {
        es: [
          'Mensaje de ofertas',
          'Mensaje que se abre en WhatsApp al tocar el botón de ofertas. Conserva {store} (el nombre de la tienda).',
        ],
        en: 'Message that opens in WhatsApp when the offers button is tapped. Placeholder: {store}, the store name.',
      },
      tokensOf('offersTemplate'),
    ),
    /** May be empty: the message then ends with the total. */
    footer: t(string(tokensOf('footer')), {
      es: [
        'Despedida',
        'Última línea del mensaje del pedido. Puede quedar vacía.',
      ],
      en: 'Last line of the order message. May be empty.',
    }),
    missingPhoneMessage: text(
      {
        es: [
          'Aviso sin número',
          'Error que se muestra en lugar del enlace de pago cuando no hay número de WhatsApp.',
        ],
        en: 'Error shown in place of the checkout link when no number is set.',
      },
      tokensOf('missingPhoneMessage'),
      TEXT_DEFAULTS.settings.whatsapp.missingPhoneMessage,
    ),
  });
};
