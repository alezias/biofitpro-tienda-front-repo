/** The `about` page (Nosotros): src/content/pages/about.yaml. */
import { z } from 'astro/zod';
import type { IconName } from '../../../components/icons/icon-paths';
import { type ImageFactory, link, meta, picture, text } from '../shared';

/** The drawings a value card can show: names of the storefront icon set, checked against it by the type. */
export const VALUE_ICONS = [
  'shield',
  'heart',
  'truck',
  'leaf',
] as const satisfies readonly IconName[];

export const aboutSchema = (image: ImageFactory) =>
  z.object({
    meta,
    story: z
      .object({
        eyebrow: text('Small line above the heading.'),
        headline: text(
          'Main heading. A phrase in single asterisks is shown in the accent color.',
        ),
        paragraphs: z
          .array(z.string())
          .min(1)
          .max(3)
          .describe(
            'One to three paragraphs under the heading. The first is the larger lead.',
          ),
        buttons: z
          .array(link)
          .min(1)
          .max(2)
          .describe('One or two buttons: the first is the main one.'),
        image: picture(image)
          .optional()
          .describe(
            'Photo beside the text. Leave the whole field out to hide the photo slot.',
          ),
      })
      .describe('Top of the page: the story of the shop.'),
    valuesEyebrow: text('Small line above the values heading.'),
    valuesTitle: text(
      'Heading of the values. A phrase in single asterisks is shown in the accent color.',
    ),
    values: z
      .array(
        z.object({
          icon: z.enum(VALUE_ICONS).describe('The drawing on the card.'),
          title: text('Name of the value.'),
          text: text('One or two sentences about the value.'),
        }),
      )
      .min(2)
      .max(6)
      .describe('Two to six values, one card each.'),
    brandsEyebrow: text('Small line above the brands heading.'),
    brandsTitle: text(
      'Heading above the brand chips, which are the catalog brands. A phrase in single asterisks is shown in the accent color.',
    ),
  });
