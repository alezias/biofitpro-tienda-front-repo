/** The `store` settings group: src/content/settings/store.yaml. */
import { z } from 'astro/zod';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../../content-text';
import { fieldKit } from '../shared';

export const storeSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, text, httpsUrl, optionalHttpsUrl } = fieldKit(language);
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
    locality: t(z.string().optional(), {
      es: [
        'Localidad para buscadores',
        'Solo la ciudad, sin país (por ejemplo, Quito), para el dato estructurado que leen Google y los mapas. Opcional: vacío, se usa la línea de ciudad. No cambia lo que se ve en el sitio.',
      ],
      en: 'The city alone, without the country, for the structured data that Google and maps read. Optional: empty uses the city line. It does not change what the site shows.',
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
