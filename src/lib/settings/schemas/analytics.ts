/** The `analytics` settings group: src/content/settings/analytics.yaml. */
import { z } from 'astro/zod';
import {
  GA4_ID_PATTERN,
  META_PIXEL_ID_PATTERN,
  TIKTOK_PIXEL_ID_PATTERN,
} from '../../analytics/ids';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { fieldKit } from '../shared';

export const analyticsSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, serviceId } = fieldKit(language);
  return z.object({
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
};
