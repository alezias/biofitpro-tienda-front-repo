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
    resultCount: z
      .object({
        one: text(
          'Count above the grid for exactly one product. {shown} and {total} are filled in, e.g. "Mostrando {shown} de {total} producto".',
        ),
        many: text(
          'Count above the grid for any other number. {shown} and {total} are filled in, e.g. "Mostrando {shown} de {total} productos".',
        ),
      })
      .describe('Count above the grid, with its singular and plural forms.'),
    loadMoreLabel: text(
      'Button under the grid that shows the next page of products, e.g. "Ver más productos".',
    ),
    emptyCollection: text('Shown when the list has no products.'),
  });
