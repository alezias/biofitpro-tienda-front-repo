/** The `nav-drawer` settings group: src/content/settings/nav-drawer.yaml. */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { fieldKit } from '../shared';

export const navDrawerSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { kind, text } = fieldKit(language);
  return z.object({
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
};
