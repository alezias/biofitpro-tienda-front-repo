/** The `store` settings group: src/content/settings/store.yaml. */
import { z } from 'astro/zod';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../../content-text';
import { fieldKit } from '../shared';
import { phoneSchema } from './whatsapp';

export const storeSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, string, text, httpsUrl, optionalHttpsUrl } =
    fieldKit(language);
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
        'Línea de ciudad del pie de página y del bloque de contacto; el sitio la usa también donde un texto escribe {city}. Dirección, ciudad, localidad y enlace del mapa cambian juntos.',
      ],
      en: 'City line of the footer and the contact block; also what the placeholder {city} shows in copy. Address, city, locality and map link change together.',
    }),
    locality: t(string().optional(), {
      es: [
        'Localidad para buscadores',
        'Solo la ciudad, sin país (por ejemplo, Quito), para el dato estructurado que leen Google y los mapas. Opcional: vacío, se usa la línea de ciudad. No cambia lo que se ve en el sitio. Dirección, ciudad, localidad y enlace del mapa cambian juntos.',
      ],
      en: 'The city alone, without the country, for the structured data that Google and maps read. Optional: empty uses the city line. It does not change what the site shows. Address, city, locality and map link change together.',
    }),
    countryCode: t(
      z.union([z.literal(''), z.string().regex(/^[A-Z]{2}$/)]).optional(),
      {
        es: [
          'Código de país',
          'Código de país de dos letras en mayúsculas (EC para Ecuador), para el dato estructurado que leen Google y los mapas. Opcional. No cambia lo que se ve en el sitio.',
        ],
        en: 'Two-letter country code in capitals (EC for Ecuador), for the structured data that Google and maps read. Optional. It does not change what the site shows.',
      },
    ),
    phone: t(phoneSchema, {
      es: [
        'Teléfono de la tienda (solo dígitos, con código de país)',
        'Teléfono del negocio: solo dígitos, con el código de país primero (593…, no 09…), de 8 a 15 dígitos. Se muestra en la tarjeta de teléfono del contacto y en los datos para buscadores. También recibe los pedidos por WhatsApp, salvo que los ajustes de WhatsApp indiquen otro número.',
      ],
      en: 'The business phone: digits only, country code first (593…, not 09…), 8 to 15 digits. Shown on the contact phone card and in the structured data for search engines. Also receives the WhatsApp orders, unless the WhatsApp settings name another number.',
    }),
    address: text({
      es: [
        'Dirección',
        'Dirección de la tienda, en el pie de página y en el bloque de contacto. Dirección, ciudad, localidad y enlace del mapa cambian juntos.',
      ],
      en: 'Street address, in the footer and the contact block. Address, city, locality and map link change together.',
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
    location: t(
      z
        .object({
          lat: t(z.number().min(-90).max(90), {
            es: [
              'Latitud',
              'Grados, de -90 a 90. Copia desde Google Maps: clic derecho sobre el marcador.',
            ],
            en: 'Latitude, in degrees from -90 to 90. Copy from Google Maps: right-click the pin.',
          }),
          lng: t(z.number().min(-180).max(180), {
            es: [
              'Longitud',
              'Grados, de -180 a 180. Copia desde Google Maps: clic derecho sobre el marcador.',
            ],
            en: 'Longitude, in degrees from -180 to 180. Copy from Google Maps: right-click the pin.',
          }),
        })
        .optional(),
      {
        es: [
          'Ubicación en el mapa (opcional)',
          'Coordenadas de la tienda: el mapa de contacto pone el marcador en ese punto y «Cómo llegar» abre la ruta hasta él. Vacío: el mapa usa el enlace del mapa y el botón busca la dirección. Copia desde Google Maps: clic derecho sobre el marcador.',
        ],
        en: 'Store coordinates: the contact map puts the pin on that point, and the directions button opens the route to it. Empty: the map uses the map link and the button searches the address. Copy from Google Maps: right-click the pin.',
      },
    ),
    mapEmbedUrl: httpsUrl({
      es: [
        'Enlace del mapa',
        'Enlace para incrustar el mapa: el src del iframe del mapa (solo https). Dirección, ciudad, localidad y enlace del mapa cambian juntos. Si la ubicación del mapa está llena, el mapa usa esa y este enlace no se usa.',
      ],
      en: 'Map embed link: the src of the map iframe. Address, city, locality and map link change together. When the map location is set, the map uses it and this link is not used.',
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
