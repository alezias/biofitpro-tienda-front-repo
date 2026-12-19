/**
 * Shapes that more than one page schema uses: a text field, a link, the search-engine block,
 * a heading with a paragraph, and an image. The page modules in ./schemas/ build on them.
 * Each field's .describe() text is its explanation in docs/content-model.md (the master glossary).
 */
import { z } from 'astro/zod';

/** An image field: the image's path (or Astro's image metadata) in the site, a string in tests. */
type ImageField = z.ZodType<{ src: string } | string>;

/** Builds an image field. The site passes Astro's `image()`, which turns a file under src/assets/ into metadata. */
export type ImageFactory = () => ImageField;

/** A text field with its explanation. */
export const text = (description: string) => z.string().describe(description);

export const link = z
  .object({
    label: text('Text of the link or button.'),
    href: text('Where it goes: a path on the site (/nosotros/) or a full URL.'),
  })
  .describe('A link or button.');

export const meta = z
  .object({
    title: text(
      'Browser tab and search-result title. Empty: the site default. Placeholder: {store}, the store name.',
    ).optional(),
    description: text(
      'Search-result and link-preview text. Empty: the site default. Placeholder: {store}.',
    ).optional(),
  })
  .describe('Search engines and link previews.');

export const textBlock = z.object({
  title: text('Heading.'),
  text: text('Paragraph.'),
});

type Described = {
  description?: unknown;
  properties?: Record<string, Described>;
  items?: Described;
};

function missingIn(node: Described, path: string): string[] {
  return Object.entries(node.properties ?? {}).flatMap(([key, field]) => {
    const name = path === '' ? key : `${path}.${key}`;
    const own =
      typeof field.description === 'string' && field.description.trim() !== ''
        ? []
        : [name];
    return [
      ...own,
      ...missingIn(field, name),
      ...(field.items ? missingIn(field.items, `${name}[]`) : []),
    ];
  });
}

/** Paths of the fields, at any depth, that have no .describe() text. Every field needs one for the glossary. */
export function undescribedFields(schema: z.ZodType): string[] {
  return missingIn(z.toJSONSchema(schema) as Described, '');
}

/** An image with its alt text; the alt text defaults to empty. */
export const picture = (image: ImageFactory) =>
  z
    .object({
      src: image().describe('An image file under src/assets/.'),
      alt: z
        .string()
        .default('')
        .describe('Text that describes the image for screen readers.'),
    })
    .describe('An image.');
