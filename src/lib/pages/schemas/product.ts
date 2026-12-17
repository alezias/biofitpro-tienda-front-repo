/** The `product` page (every product page): src/content/pages/product.yaml. */
import { z } from 'astro/zod';
import { text, textBlock } from '../shared';

export const productSchema = () =>
  z.object({
    metaSuffix: text(
      'Added after the product name in the browser tab, e.g. " — My Shop".',
    ),
    breadcrumbHome: text('First item of the breadcrumb, e.g. "Home".'),
    optionsLegend: text('Label above the variant buttons, e.g. "Size".'),
    addToCart: text('Text of the add-to-cart button.'),
    accordion: z
      .array(textBlock)
      .describe(
        'Fold-out blocks under the description (shipping, returns…), on every product.',
      ),
    relatedTitle: text('Heading of the related products.'),
  });
