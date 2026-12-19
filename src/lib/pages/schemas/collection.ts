/**
 * The listing pages (Tienda, each category, Combos): src/content/pages/collection.yaml. Each label
 * with {n} placeholders is filled in by the page (see src/lib/text.ts).
 */
import { z } from 'astro/zod';
import { SORT_MODES } from '../../catalog/listing';
import { text } from '../shared';

export const collectionSchema = () =>
  z.object({
    metaSuffix: text(
      'Added after the page name in the browser tab, e.g. " — {store}". {store} becomes the store name.',
    ),
    homeLabel: text(
      'First item of the breadcrumb: the home page, e.g. "Inicio".',
    ),
    shopLabel: text(
      'Name of the store: the title of the Tienda page and its breadcrumb item, e.g. "Tienda".',
    ),
    breadcrumbLabel: text(
      'Accessible name of the breadcrumb, e.g. "Ruta de navegación".',
    ),
    categoriesLabel: text(
      'Accessible name of the row of category chips, e.g. "Categorías".',
    ),
    allLabel: text('Chip that shows every product, e.g. "Todos".'),
    combosLabel: text('Chip and title of the combos list, e.g. "Combos".'),
    freeShippingBadge: text(
      'Badge in the page header. {threshold} becomes the free-shipping amount, e.g. "Envío gratis desde {threshold}".',
    ),
    sortLabel: text('Label of the sort menu, e.g. "Ordenar".'),
    sortOptions: z
      .array(
        z.object({
          value: z
            .enum(SORT_MODES)
            .describe(
              'Internal value: popular, price-asc or price-desc. Keep as is.',
            ),
          label: text('Option text.'),
        }),
      )
      .describe('Sort menu options, in the order they show.'),
    searchLabel: text(
      'Accessible name of the search field, e.g. "Buscar productos". Screen readers read it; the field shows the placeholder.',
    ),
    searchPlaceholder: text(
      'Hint text inside the empty search field, e.g. "Buscar por producto, marca o categoría".',
    ),
    resultCount: text(
      'Count above the grid. {shown} and {total} are filled in, e.g. "Mostrando {shown} de {total} productos".',
    ),
    queryCount: z
      .object({
        one: text(
          'Count for exactly one product found by a search. Placeholders: {n} (the number, 1) and {q} (the text searched), e.g. "{n} resultado para «{q}»".',
        ),
        many: text(
          'Count for any other number of products found by a search. Placeholders: {n} and {q}, e.g. "{n} resultados para «{q}»".',
        ),
      })
      .describe(
        'Count above the grid while a search is on. {n} becomes the number of products found and {q} the text searched.',
      ),
    emptySearch: text(
      'Message when no product matches the search. Placeholder: {q}, the text searched, e.g. "No encontramos productos para «{q}»."',
    ),
    clearSearchLabel: text(
      'Button that empties the search field and shows every product again, e.g. "Borrar búsqueda".',
    ),
    loadMoreLabel: text(
      'Button under the grid that shows the next page of products, e.g. "Ver más productos".',
    ),
    emptyCollection: text('Shown when the list has no products.'),
  });
