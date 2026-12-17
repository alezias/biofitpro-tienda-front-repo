/** The `home` page (Inicio): src/content/pages/home.yaml. */
import { z } from 'astro/zod';
import {
  type ImageFactory,
  link,
  meta,
  picture,
  text,
  textBlock,
} from '../shared';

export const homeSchema = (image: ImageFactory) =>
  z.object({
    meta,
    hero: z
      .object({
        title: text('Main heading of the home page.'),
        text: text('Paragraph under the heading.'),
        ctaPrimary: link.describe('Main button.'),
        ctaSecondary: link.describe('Second button.'),
        note: text('Small print under the buttons.'),
        image: picture(image).describe('Large picture beside the heading.'),
      })
      .describe('Top banner of the home page.'),
    themeBar: z
      .object({
        text: text('Text of the strip.'),
        cta: link.describe('First link.'),
        cta2: link.describe('Second link.'),
      })
      .describe('Strip under the banner.'),
    collections: z
      .object({ title: text('Heading of the categories section.') })
      .describe('Categories section.'),
    products: z
      .object({
        title: text('Heading of the products section.'),
        countLabel: text('Text after the number of products, e.g. "products".'),
      })
      .describe('Products section.'),
    values: z
      .array(textBlock)
      .describe(
        'Short blocks on what the store stands for (heading + paragraph each).',
      ),
    quote: z
      .object({ text: text('The quote.'), author: text('Who said it.') })
      .describe('A quote between sections.'),
    colophon: z
      .object({
        eyebrow: text('Small line above the heading.'),
        title: text('Heading.'),
        text: text('Paragraph.'),
        ctaPrimary: link.describe('Main button.'),
        ctaSecondary: link.describe('Second button.'),
        ctaThemes: link.describe('Third link.'),
        stack: z
          .array(
            z.object({
              strong: text('Highlighted word.'),
              text: text('Text after it.'),
            }),
          )
          .describe('List of highlighted items.'),
        env: z
          .object({
            prefix: text('Text before the copyable value.'),
            value: text('Value shown.'),
            copyValue: text('Value copied by the copy button.'),
            copiedLabel: text('Shown after copying, e.g. "Copied".'),
          })
          .describe('Copyable line.'),
      })
      .describe('Closing section of the home page.'),
  });
