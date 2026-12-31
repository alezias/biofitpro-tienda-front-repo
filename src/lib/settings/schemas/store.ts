/** The `store` settings group: src/content/settings/store.yaml. */
import { z } from 'astro/zod';
import { message } from '../../content-messages';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../../content-text';
import { emptyOr, fieldKit, optionalNumber } from '../shared';
import { phoneSchema } from './whatsapp';

export const storeSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, string, text, optionalHttpsUrl } = fieldKit(language);
  // A social account is a handle and a link, both or neither: the CMS may leave the group out or empty.
  const social = (network: string, field: FieldText) =>
    t(
      z
        .object({
          handle: t(string().optional(), {
            es: [
              `Usuario de ${network}`,
              `Usuario de ${network}, tal como se muestra en el sitio. Con el enlace vacío, la cuenta no se muestra.`,
            ],
            en: `${network} handle, as shown on the site. With the link empty, the account is not shown.`,
          }),
          url: optionalHttpsUrl({
            es: [
              `Enlace de ${network}`,
              `Enlace del perfil de ${network} (solo https). Con el usuario vacío, la cuenta no se muestra.`,
            ],
            en: `${network} profile link (https only). With the handle empty, the account is not shown.`,
          }),
        })
        .superRefine((value, ctx) => {
          if (Boolean(value.handle) !== Boolean(value.url))
            ctx.addIssue({
              code: 'custom',
              message: message('bothOrNeither', language),
              input: value,
            });
        })
        .optional(),
      field,
    );

  return z.object({
    kind: kind('store'),
    city: text({
      es: [
        'Ciudad',
        'Línea de ciudad del pie de página y del bloque de contacto; el sitio la usa también donde un texto escribe {city}. Dirección, ciudad, localidad y ubicación en el mapa cambian juntos.',
      ],
      en: 'City line of the footer and the contact block; also what the placeholder {city} shows in copy. Address, city, locality and map location change together.',
    }),
    locality: t(string().optional(), {
      es: [
        'Localidad para buscadores',
        'La ciudad sola, sin país (por ejemplo, Quito), que Google y los mapas leen como parte de la dirección de la tienda. No se ve en el sitio. Opcional: vacío, se usa la línea de ciudad. Dirección, ciudad, localidad y ubicación en el mapa cambian juntos.',
      ],
      en: 'The city alone, without the country (for example, Quito), which Google and maps read as part of the store address. It is not shown on the site. Optional: empty uses the city line. Address, city, locality and map location change together.',
    }),
    countryCode: t(
      emptyOr(
        z.string().regex(/^[A-Z]{2}$/, message('countryFormat', language)),
      ).optional(),
      {
        es: [
          'Código de país',
          'Las dos letras del país de la tienda, en mayúsculas (EC para Ecuador). Google y los mapas las leen como parte de la dirección, y se agregan al nombre de la tienda si alguien instala el sitio como app. Opcional. No cambia lo que se ve en las páginas.',
        ],
        en: "The two letters of the store's country, in capitals (EC for Ecuador). Google and maps read them as part of the address, and they are added to the store name when someone installs the site as an app. Optional. It does not change what the pages show.",
      },
    ),
    phone: t(phoneSchema(language), {
      es: [
        'Teléfono de la tienda (solo dígitos, con código de país)',
        'Teléfono del negocio: solo dígitos, con el código de país primero (593…, no 09…), de 8 a 15 dígitos. Se muestra en la tarjeta de teléfono del contacto y en los datos para buscadores. También recibe los pedidos por WhatsApp, salvo que los ajustes de WhatsApp indiquen otro número.',
      ],
      en: 'The business phone: digits only, country code first (593…, not 09…), 8 to 15 digits. Shown on the contact phone card and in the structured data for search engines. Also receives the WhatsApp orders, unless the WhatsApp settings name another number.',
    }),
    address: t(string().optional(), {
      es: [
        'Dirección',
        'Dirección de la tienda, en el pie de página y en el bloque de contacto. Vacía: desaparecen la tarjeta de dirección del contacto y la dirección del pie de página, y los datos para buscadores no llevan calle. Dirección, ciudad, localidad y ubicación en el mapa cambian juntos.',
      ],
      en: 'Street address, in the footer and the contact block. Empty: the address card and the footer address are gone, and the structured data has no street. Address, city, locality and map location change together.',
    }),
    hours: t(string().optional(), {
      es: [
        'Horario',
        'Línea de horario de atención, en el bloque de contacto. Vacía: desaparecen la tarjeta de horario y la línea del pie de página, y los datos para buscadores no llevan horario.',
      ],
      en: 'Opening hours line, in the contact block. Empty: the hours card and the footer line are gone, and the structured data has no hours.',
    }),
    tiktok: social('TikTok', {
      es: [
        'TikTok',
        'Cuenta de TikTok. Vacía (usuario y enlace): desaparecen la tarjeta de TikTok del contacto, su enlace del pie de página, su tarjeta de la portada y el dato de los datos para buscadores. Si Instagram tampoco tiene cuenta, la sección de redes de la portada no se muestra.',
      ],
      en: 'TikTok account. Empty (handle and link): the TikTok card on the contact page, its footer link, its card on the home page and its structured data are gone. If Instagram has no account either, the social section of the home page is not shown.',
    }),
    instagram: social('Instagram', {
      es: [
        'Instagram',
        'Cuenta de Instagram. Vacía (usuario y enlace): desaparecen la tarjeta de Instagram del contacto, su enlace del pie de página, sus publicaciones y botones en la portada y el dato de los datos para buscadores. Si TikTok tampoco tiene cuenta, la sección de redes de la portada no se muestra.',
      ],
      en: 'Instagram account. Empty (handle and link): the Instagram card on the contact page, its footer link, its posts and buttons on the home page and its structured data are gone. If TikTok has no account either, the social section of the home page is not shown.',
    }),
    linktree: optionalHttpsUrl({
      es: [
        'Enlace de Linktree',
        'Dirección de la página de enlaces (Linktree); solo https. Hoy nada en el sitio la muestra: vacía, no cambia nada.',
      ],
      en: 'Link page URL (Linktree), https only. Nothing on the site shows it yet: empty changes nothing.',
    }),
    freeShippingThreshold: t(optionalNumber(z.number().nonnegative()), {
      es: [
        'Envío gratis desde',
        'Subtotal en dólares desde el cual el envío es gratis; 0 = siempre gratis. Vacío: la tienda no ofrece envío gratis, y desaparecen las insignias de envío gratis (productos, tienda y tarjetas), la barra de envío gratis y la línea de envío gratis del carrito vacío, y la línea de envío gratis del mensaje de WhatsApp. Los demás textos que escriban {threshold} impiden guardar o publicar: cambia primero esos textos y después vacía el monto.',
      ],
      en: 'Subtotal in dollars from which shipping is free; 0 = always free. Empty: the store has no free shipping, and the free-shipping badges (product, shop and cards), the free-shipping bar and the empty-cart free-shipping line, and the free-shipping line of the WhatsApp message are gone. Any other text that writes {threshold} stops saving or publishing: change those texts first, then empty the amount.',
    }),
    cardSurchargePct: t(optionalNumber(z.number().nonnegative()), {
      es: [
        'Recargo con tarjeta (%)',
        'Recargo por pagar con tarjeta, en porcentaje: 0 o más. Vacío: la tienda no cobra recargo; el sitio no calcula nada con este número, solo lo escribe donde un texto pone {surcharge}, y esos textos impiden guardar o publicar: cambia primero esos textos y después vacía el monto.',
      ],
      en: 'Card surcharge in percent, 0 or more. Empty: the store charges no surcharge; the site computes nothing with this number, it only writes it where a text puts {surcharge}, and those texts stop saving or publishing: change those texts first, then empty the amount.',
    }),
    healthDisclaimer: t(string().optional(), {
      es: [
        'Aviso de salud',
        'Aviso al final de cada página, en el pie de página. Opcional: vacío, no se muestra nada.',
      ],
      en: 'Notice at the bottom of every page, in the footer. Optional: empty shows nothing.',
    }),
    businessLine: t(string().optional(), {
      es: [
        'Qué vende la tienda',
        'En pocas palabras, en minúsculas y sin punto final (por ejemplo, café en grano). Sale en la descripción que se ve al instalar el sitio como app, entre el nombre de la tienda y la ciudad. Opcional: vacío, la descripción solo dice el nombre y la ciudad.',
      ],
      en: 'In a few words, in lower case and without a final period (for example, coffee beans). Shows in the description seen when someone installs the site as an app, between the store name and the city. Optional: empty leaves only the name and the city.',
    }),
    orderPrefix: t(
      emptyOr(
        z
          .string()
          .regex(/^[A-Z0-9]{1,6}$/, message('orderPrefixFormat', language)),
      ).optional(),
      {
        es: [
          'Letras del código de pedido',
          'Lo primero del código de cada pedido por WhatsApp (con TD, el código es TD-1219-K7QX). De 1 a 6 letras mayúsculas o números, sin guion. Opcional: vacío, el código empieza con la fecha. Los pedidos ya enviados conservan su código.',
        ],
        en: 'The start of the code of each WhatsApp order (with TD, the code is TD-1219-K7QX). 1 to 6 capital letters or digits, with no hyphen. Optional: empty starts the code with the date. Orders already sent keep their code.',
      },
    ),
    // Both coordinates or neither: the CMS may leave the group out or empty.
    location: t(
      z
        .object({
          lat: t(z.number().min(-90).max(90).optional(), {
            es: [
              'Latitud',
              'Grados, de -90 a 90. Copia desde Google Maps: clic derecho sobre el marcador.',
            ],
            en: 'Latitude, in degrees from -90 to 90. Copy from Google Maps: right-click the pin.',
          }),
          lng: t(z.number().min(-180).max(180).optional(), {
            es: [
              'Longitud',
              'Grados, de -180 a 180. Copia desde Google Maps: clic derecho sobre el marcador.',
            ],
            en: 'Longitude, in degrees from -180 to 180. Copy from Google Maps: right-click the pin.',
          }),
        })
        .superRefine((value, ctx) => {
          if ((value.lat === undefined) !== (value.lng === undefined))
            ctx.addIssue({
              code: 'custom',
              message: message('bothOrNeither', language),
              input: value,
            });
        })
        .optional(),
      {
        es: [
          'Ubicación en el mapa (opcional)',
          'Coordenadas de la tienda: el mapa de contacto pone el marcador en ese punto y «Cómo llegar» abre la ruta hasta él. Vacío: el mapa usa el enlace de respaldo del sitio, si lo hay, y el botón busca la dirección (si no hay dirección, el botón desaparece). Copia desde Google Maps: clic derecho sobre el marcador.',
        ],
        en: 'Store coordinates: the contact map puts the pin on that point, and the directions button opens the route to it. Empty: the map uses the fallback link of the site, if there is one, and the button searches the address (with no address, the button is gone). Copy from Google Maps: right-click the pin.',
      },
    ),
    mapEmbedUrl: optionalHttpsUrl({
      es: [
        'Enlace del mapa',
        'El mapa que se ve en la página de contacto cuando "Ubicación en el mapa (opcional)" está vacía. Pega un enlace de Google Maps para insertar el mapa (solo https), por ejemplo https://www.google.com/maps?q=latitud,longitud&output=embed con los números de la tienda. El enlace corto de "Compartir" no sirve. Vacío, sin ubicación: no hay mapa, y desaparecen la sección del mapa, su botón "Cómo llegar" y el enlace de la dirección que lleva a él. Dirección, ciudad, localidad y ubicación en el mapa cambian juntos.',
      ],
      en: 'The map shown on the contact page when "Location" is empty. Paste a Google Maps embed link (https only), for example https://www.google.com/maps?q=latitude,longitude&output=embed with the numbers of the store. The short "Share" link does not work. Empty, with no location: there is no map, and the map section, its "Cómo llegar" button and the address link to it are gone. Address, city, locality and map location change together.',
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
