/**
 * The listing pages (Tienda, each category, Combos): src/content/pages/collection.yaml. Each label
 * with {n} placeholders is filled in by the page (see src/lib/text.ts).
 */
import { z } from 'astro/zod';
import { SORT_MODES } from '../../catalog/listing';
import type { CatalogRef } from '../../commerce/schema';
import { DEFAULT_LANGUAGE, type Language } from '../../content-text';
import { sharedFields } from '../shared';

/** The listing pages' copy. `productRef` is the link to a product, which `firstCombos` holds (a `reference()` for local files). */
export const collectionSchema = (
  language: Language = DEFAULT_LANGUAGE,
  productRef: CatalogRef = z.string(),
) => {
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
    breadcrumbLabel: text({
      es: [
        'Accesible: ruta',
        'Nombre de la ruta de navegación para lectores de pantalla. Ej.: "Ruta de navegación".',
      ],
      en: 'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
    }),
    categoriesLabel: text({
      es: [
        'Accesible: categorías',
        'Nombre de la fila de categorías para lectores de pantalla. Ej.: "Categorías".',
      ],
      en: 'Accessible name of the row of category chips, e.g. "Categorías".',
    }),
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
    firstCombos: t(z.array(productRef).optional(), {
      es: [
        'Combos primero',
        'Combos que van primero, en este orden, en la página Combos y en Inicio, que muestra los 3 primeros. Los demás siguen por su número de Orden. Un producto que no es combo se ignora.',
      ],
      en: 'Combos that go first, in this order, on the Combos page and on the home page, which shows the first 3. The rest follow by their Order number. A product that is not a combo is ignored.',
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
      z.array(
        z.object({
          value: t(z.enum(SORT_MODES), {
            es: [
              'Valor (interno)',
              'Valor interno: popular, price-asc o price-desc. No lo cambies.',
            ],
            en: 'Internal value: popular, price-asc or price-desc. Keep as is.',
          }),
          label: text({
            es: [
              'Texto',
              'Lo que se lee en esa opción del menú de orden. Ej.: "Precio: menor a mayor".',
            ],
            en: 'Option text.',
          }),
        }),
      ),
      {
        es: [
          'Opciones de orden',
          'Opciones del menú para ordenar, en el orden en que se muestran.',
        ],
        en: 'Sort menu options, in the order they show.',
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
