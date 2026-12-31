/** The `analytics` settings group: src/content/settings/analytics.yaml. */
import { z } from 'astro/zod';
import {
  GA4_ID_PATTERN,
  META_PIXEL_ID_PATTERN,
  TIKTOK_PIXEL_ID_PATTERN,
} from '../../analytics/ids';
import { TEXT_DEFAULTS } from '../../content-defaults';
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
    consentRequired: t(
      z.boolean().default(TEXT_DEFAULTS.settings.analytics.consentRequired),
      {
        es: [
          'Pedir consentimiento',
          'Espera el permiso del visitante antes de medir las visitas. Encendido: ningún servicio carga ni envía eventos hasta que el visitante acepte; aún no hay aviso para aceptar, así que déjalo apagado hasta que exista. La medición además tiene que estar activada en el sitio publicado; eso lo hace el desarrollador.',
        ],
        en: "Waits for the visitor's permission before measuring visits. On: no service loads or sends an event until the visitor accepts; there is no consent banner yet, so leave it off until one exists. Measuring also has to be switched on for the published site; the developer does that.",
      },
    ),
  });
};
