/** The `header` settings group: src/content/settings/header.yaml. */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { message } from '../../content-messages';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { fieldKit } from '../shared';

/**
 * The most links the main menu holds: eight, so an editor can add to today's five. The count is a bound only:
 * whether the links fit the desktop bar depends on their letters, and is checked at publish (linkWidthOf in
 * site/menu-width.ts). See docs/content-model.md, "Links in the menus".
 */
export const MAX_MENU_LINKS = 8;

export const headerSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, text, menuLink } = fieldKit(language);
  return z.object({
    kind: kind('header'),
    nav: t(
      z
        .array(menuLink)
        .min(1, { error: message('menuEmpty', language), abort: true })
        .max(MAX_MENU_LINKS, {
          error: message('menuFull', language, { max: MAX_MENU_LINKS }),
        }),
      {
        es: [
          'Menú principal',
          `Enlaces del menú principal, en el orden en que se muestran. Entre 1 y ${MAX_MENU_LINKS}. Los nombres largos pueden no caber todos en la barra de escritorio: si no caben, la publicación lo avisa. Si no caben en una pantalla mediana, ahí se ve el botón de menú. Un enlace a /tienda/combos/ se muestra solo si hay combos en el catálogo.`,
        ],
        en: `Links of the main menu, in the order they show. From 1 to ${MAX_MENU_LINKS}. Long names may not all fit the desktop bar: if they do not, the publish says so. If they do not fit a medium-sized screen, the menu button shows there instead. A link to /tienda/combos/ shows only when the catalog has combos.`,
      },
    ),
    whatsappLabel: text({
      es: ['Botón de WhatsApp', 'Texto del botón de WhatsApp del encabezado.'],
      en: 'Label of the WhatsApp button.',
    }),
    skipLabel: text(
      {
        es: [
          'Enlace: saltar al contenido',
          'Texto del enlace que salta el encabezado y va al contenido de la página; solo se ve cuando recibe el foco del teclado.',
        ],
        en: 'Label of the link that jumps past the header to the page content; it shows only when it has keyboard focus.',
      },
      [],
      TEXT_DEFAULTS.settings.header.skipLabel,
    ),
    aria: t(
      z
        .object({
          logo: text(
            {
              es: [
                'Accesible: logo',
                'Nombre del enlace del logo para lectores de pantalla. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
              ],
              en: 'Screen-reader name of the logo link. Placeholder: {store}.',
            },
            STORE_TOKENS,
            TEXT_DEFAULTS.settings.header.aria.logo,
          ),
          nav: text(
            {
              es: [
                'Accesible: menú principal',
                'Nombre del menú principal para lectores de pantalla.',
              ],
              en: 'Screen-reader name of the main menu.',
            },
            [],
            TEXT_DEFAULTS.settings.header.aria.nav,
          ),
          cart: text(
            {
              es: [
                'Accesible: carrito',
                'Nombre del botón del carrito para lectores de pantalla.',
              ],
              en: 'Screen-reader name of the cart button.',
            },
            [],
            TEXT_DEFAULTS.settings.header.aria.cart,
          ),
          menu: text(
            {
              es: [
                'Accesible: menú',
                'Nombre del botón de menú en pantallas pequeñas, para lectores de pantalla.',
              ],
              en: 'Screen-reader name of the menu button on small screens.',
            },
            [],
            TEXT_DEFAULTS.settings.header.aria.menu,
          ),
        })
        .default(TEXT_DEFAULTS.settings.header.aria),
      {
        es: [
          'Nombres accesibles',
          'Nombres de los controles del encabezado para lectores de pantalla.',
        ],
        en: 'Screen-reader names of the header controls.',
      },
    ),
    theme: t(
      z
        .object({
          toLight: text(
            {
              es: [
                'Accesible: modo claro',
                'Nombre del botón de tema para lectores de pantalla mientras la página está oscura.',
              ],
              en: 'Screen-reader name of the theme button while the page is dark.',
            },
            [],
            TEXT_DEFAULTS.settings.header.theme.toLight,
          ),
          toDark: text(
            {
              es: [
                'Accesible: modo oscuro',
                'Nombre del botón de tema para lectores de pantalla mientras la página está clara.',
              ],
              en: 'Screen-reader name of the theme button while the page is light.',
            },
            [],
            TEXT_DEFAULTS.settings.header.theme.toDark,
          ),
        })
        .default(TEXT_DEFAULTS.settings.header.theme),
      {
        es: [
          'Tema claro y oscuro',
          'Nombres del botón de tema claro y oscuro para lectores de pantalla.',
        ],
        en: 'Screen-reader names of the light and dark theme button.',
      },
    ),
  });
};
