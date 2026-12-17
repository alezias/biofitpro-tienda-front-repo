/** The `not-found` page (the 404 page): src/content/pages/not-found.yaml. */
import { z } from 'astro/zod';
import { link, meta, text } from '../shared';

export const notFoundSchema = () =>
  z.object({
    meta,
    title: text('Main heading.'),
    text: text('Paragraph.'),
    ctaPrimary: link.describe('Main button.'),
    ctaSecondary: link.describe('Second button.'),
  });
