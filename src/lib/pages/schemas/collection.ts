/** The `collection` page (every category page): src/content/pages/collection.yaml. */
import { z } from 'astro/zod';
import { text } from '../shared';

export const collectionSchema = () =>
  z.object({
    metaSuffix: text(
      'Added after the category name in the browser tab, e.g. " — My Shop".',
    ),
    allTag: text('Filter chip that shows every product, e.g. "All".'),
    sortLabel: text('Label of the sort menu.'),
    sortOptions: z
      .array(
        z.object({
          value: text('Internal value; keep as is.'),
          label: text('Option text.'),
        }),
      )
      .describe('Sort menu options.'),
    emptyCollection: text('Shown when the category has no products.'),
    emptyFilter: text('Shown when the filter matches no products.'),
  });
