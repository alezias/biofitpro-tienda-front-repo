/** The `about` page (Nosotros): src/content/pages/about.yaml. */
import { z } from 'astro/zod';
import { type ImageFactory, link, meta, picture, text } from '../shared';

export const aboutSchema = (image: ImageFactory) =>
  z.object({
    meta,
    hero: z
      .object({
        title: text('Main heading.'),
        paragraphs: z
          .array(z.string())
          .describe('Paragraphs under the heading.'),
        image: picture(image).describe('Picture beside the text.'),
      })
      .describe('Top of the page.'),
    numbers: z
      .array(
        z.object({
          num: text('The figure, e.g. "12k".'),
          label: text('What it counts.'),
        }),
      )
      .describe('Key figures.'),
    themeBlock: z
      .object({
        eyebrow: text('Small line above the heading.'),
        title: text('Heading.'),
        textHtml: text('Paragraph; may contain HTML links.'),
        cta: link.describe('Button.'),
        howTitle: text('Heading of the list.'),
        howItemsHtml: z
          .array(z.string())
          .describe('List items; may contain HTML.'),
      })
      .describe('Highlighted block.'),
    cta: z
      .object({
        title: text('Heading.'),
        text: text('Paragraph.'),
        button: link.describe('Button.'),
      })
      .describe('Closing call to action.'),
  });
