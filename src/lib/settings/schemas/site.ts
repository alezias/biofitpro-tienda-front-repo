/** The `site` settings group: src/content/settings/site.yaml. */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { fieldKit } from '../shared';

export const siteSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { kind, text, verificationToken } = fieldKit(language);
  return z.object({
    kind: kind('site'),
    name: text({
      es: [
        'Nombre de la tienda',
        'Nombre de la tienda, escrito una sola vez aquí. Los demás textos lo nombran con {store}; el pie de página lo muestra como texto del logo.',
      ],
      en: 'Store name, written once here. Other copy names it with the placeholder {store}; the footer shows it as the logo text.',
    }),
    titleSeparator: text(
      {
        es: [
          'Separador del título',
          'Va entre el nombre de la página y el de la tienda en la pestaña del navegador: "Nosotros — BioFitPro".',
        ],
        en: 'Goes between the page name and the store name in the browser tab: "About — BioFitPro".',
      },
      [],
      TEXT_DEFAULTS.settings.site.titleSeparator,
    ),
    defaultTitle: text(
      {
        es: [
          'Título de la página de inicio',
          'Título de la pestaña del navegador de la página de inicio y de las páginas que no definen uno. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
        ],
        en: 'Browser-tab title of the home page and of pages that set none. Placeholder: {store}.',
      },
      STORE_TOKENS,
    ),
    defaultDescription: text(
      {
        es: [
          'Descripción por defecto',
          'Texto de búsqueda y de vista previa al compartir, para las páginas que no definen uno. Conserva {city}: el sitio lo reemplaza por la ciudad de la tienda.',
        ],
        en: 'Search and share text of pages that set none. Placeholder: {city}, the store city.',
      },
      STORE_TOKENS,
    ),
    shareImageAlt: text(
      {
        es: [
          'Texto alternativo de la imagen para compartir',
          'Describe la imagen que se usa por defecto al compartir, para lectores de pantalla y vistas previas de enlaces. Conserva {city}: el sitio lo reemplaza por la ciudad de la tienda.',
        ],
        en: 'Text that describes the default share image, for screen readers and link previews. Placeholder: {city}, the store city.',
      },
      STORE_TOKENS,
    ),
    newTabHint: text(
      {
        es: [
          'Aviso de pestaña nueva',
          'Aviso, con sus paréntesis, que oyen los lectores de pantalla tras el texto de un enlace que se abre en una pestaña nueva. No se ve en la página.',
        ],
        en: 'Hint, with its parentheses, that screen readers hear after the text of a link that opens in a new tab. It is not shown on the page.',
      },
      [],
      TEXT_DEFAULTS.settings.site.newTabHint,
    ),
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
};
