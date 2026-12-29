/** The `header` settings group: src/content/settings/header.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { STORE_TOKENS } from '../../content-tokens';
import { fieldKit } from '../shared';

export const headerSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, kind, text } = fieldKit(language);
  return z.object({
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
          es: [
            'Menú: Combos',
            'Texto del enlace de los combos. El enlace solo se muestra si hay algún combo en el catálogo.',
          ],
          en: 'Label of the combos link. The link shows only when the catalog has a combo.',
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
        logo: text(
          {
            es: [
              'Accesible: logo',
              'Nombre del enlace del logo para lectores de pantalla. Conserva {store}: el sitio lo reemplaza por el nombre de la tienda.',
            ],
            en: 'Screen-reader name of the logo link. Placeholder: {store}.',
          },
          STORE_TOKENS,
        ),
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
};
