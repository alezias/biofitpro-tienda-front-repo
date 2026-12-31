/**
 * The listing pages (Tienda, each category, Combos): src/content/pages/collection.yaml. Each label
 * with {n} placeholders is filled in by the page (see src/lib/text.ts).
 */
import { z } from 'astro/zod';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { sharedFields } from '../shared';

export const collectionSchema = (language: Language = DEFAULT_LANGUAGE) => {
  const { t, text } = sharedFields(language);
  return z.object({
    homeLabel: text({
      es: [
        'Inicio (migas)',
        'Primer elemento de la ruta de navegación: la página de inicio. Ej.: "Inicio".',
      ],
      en: 'First item of the breadcrumb: the home page, e.g. "Inicio".',
    }),
    shopLabel: text({
      es: [
        'Tienda',
        'Nombre de la tienda: título de la página Tienda y elemento de la ruta de navegación. Ej.: "Tienda".',
      ],
      en: 'Name of the store: the title of the Tienda page and its breadcrumb item, e.g. "Tienda".',
    }),
    breadcrumbLabel: text(
      {
        es: [
          'Accesible: ruta',
          'Nombre de la ruta de navegación para lectores de pantalla. Ej.: "Ruta de navegación".',
        ],
        en: 'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
      },
      [],
      TEXT_DEFAULTS.pages.collection.breadcrumbLabel,
    ),
    categoriesLabel: text(
      {
        es: [
          'Accesible: categorías',
          'Nombre de la fila de categorías para lectores de pantalla. Ej.: "Categorías".',
        ],
        en: 'Accessible name of the row of category chips, e.g. "Categorías".',
      },
      [],
      TEXT_DEFAULTS.pages.collection.categoriesLabel,
    ),
    allLabel: text({
      es: [
        'Filtro "todos"',
        'Botón de la fila de categorías que muestra todos los productos. Ej.: "Todos".',
      ],
      en: 'Chip that shows every product, e.g. "Todos".',
    }),
    combosLabel: text({
      es: [
        'Combos',
        'Botón de la fila de categorías y título de la lista de combos. Solo se muestra si hay algún combo en el catálogo. Ej.: "Combos".',
      ],
      en: 'Chip and title of the combos list, e.g. "Combos". Shown only when the catalog has a combo.',
    }),
    freeShippingBadge: text(
      {
        es: [
          'Envío gratis',
          'Insignia en el encabezado de la página. Conserva {threshold}: el sitio lo reemplaza por el monto de envío gratis. En el teléfono no se muestra: ya lo dice la barra superior. Ej.: "Envío gratis desde {threshold}".',
        ],
        en: 'Badge in the page header, hidden on phones (the top bar already says it). {threshold} becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}".',
      },
      ['threshold'],
    ),
    sortLabel: text({
      es: [
        'Etiqueta de orden',
        'Texto del menú para ordenar los productos. Ej.: "Ordenar".',
      ],
      en: 'Label of the sort menu, e.g. "Ordenar".',
    }),
    sortOptions: t(
      z.object({
        popular: text({
          es: [
            'Más pedidos',
            'Primera opción: el orden de la lista. Ej.: "Más pedidos".',
          ],
          en: 'First option: the order of the list, e.g. "Más pedidos".',
        }),
        priceAsc: text({
          es: [
            'Precio: de menor a mayor',
            'Segunda opción. Ej.: "Precio: menor a mayor".',
          ],
          en: 'Second option, the lowest price first, e.g. "Precio: menor a mayor".',
        }),
        priceDesc: text({
          es: [
            'Precio: de mayor a menor',
            'Tercera opción. Ej.: "Precio: mayor a menor".',
          ],
          en: 'Third option, the highest price first, e.g. "Precio: mayor a menor".',
        }),
      }),
      {
        es: [
          'Opciones de orden',
          'Los textos de las tres opciones del menú para ordenar.',
        ],
        en: 'Texts of the three options of the sort menu.',
      },
    ),
    resultCount: t(
      z.object({
        one: text(
          {
            es: [
              'Uno',
              'Contador sobre la lista cuando hay exactamente un producto. Conserva {shown} y {total}: el sitio los rellena. Ej.: "{shown} de {total} producto".',
            ],
            en: 'Count above the grid for exactly one product. {shown} and {total} are filled in, e.g. "{shown} de {total} producto".',
          },
          ['shown', 'total'],
        ),
        many: text(
          {
            es: [
              'Varios',
              'Contador sobre la lista para cualquier otra cantidad. Conserva {shown} y {total}: el sitio los rellena. Ej.: "{shown} de {total} productos".',
            ],
            en: 'Count above the grid for any other number. {shown} and {total} are filled in, e.g. "{shown} de {total} productos".',
          },
          ['shown', 'total'],
        ),
      }),
      {
        es: [
          'Contador',
          'Contador sobre la lista de productos, con su forma para uno y para varios.',
        ],
        en: 'Count above the grid, with its singular and plural forms.',
      },
    ),
    loadMoreLabel: text({
      es: [
        'Ver más',
        'Botón bajo la lista que muestra la siguiente tanda de productos. Ej.: "Ver más productos".',
      ],
      en: 'Button under the grid that shows the next page of products, e.g. "Ver más productos".',
    }),
    emptyCollection: text({
      es: [
        'Categoría vacía',
        'Mensaje que se muestra cuando la lista no tiene productos.',
      ],
      en: 'Shown when the list has no products.',
    }),
  });
};
