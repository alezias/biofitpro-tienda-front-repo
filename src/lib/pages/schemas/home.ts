/**
 * Copy of the home page (src/content/pages/home.yaml): a list of sections, shown in list order.
 * Each section names its kind in `type`; the list may reorder, hide or repeat them.
 * The `pages` union in ../schema.ts adds the `template` field.
 *
 * Headings take words between *asterisks* to mark them for emphasis.
 * Each field's .describe() text is its explanation in docs/content-model.md (the master glossary).
 */
import { z } from 'astro/zod';
import { type ImageFactory, link, meta, picture, text } from '../shared';

const heading = z
  .object({
    eyebrow: text('Small line above the title.'),
    title: text('Heading. Words between *asterisks* are emphasized.'),
  })
  .describe('Heading of a section.');

/** Fields every section has: its kind, whether it is hidden, and its anchor on the page. */
const section = <T extends string>(type: T) =>
  z.object({
    type: z
      .literal(type)
      .describe(
        'Kind of section. Set when the section is added; do not change it.',
      ),
    hidden: z
      .boolean()
      .default(false)
      .describe('Hide the section without deleting its copy.'),
    anchor: z
      .string()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Use lowercase letters, digits and single hyphens.',
      )
      .optional()
      .describe(
        'Name of the section in a link (/#name): lowercase letters, digits and hyphens.',
      ),
  });

export function homeSchema(image: ImageFactory) {
  const photo = picture(image);

  const hero = section('hero')
    .extend({
      variant: z
        .enum(['lifestyle', 'producto'])
        .default('lifestyle')
        .describe(
          'Hero variant: lifestyle (full-width photo behind the copy) or producto (packshots beside the copy, with a product card). Each variant shows only the fields it needs.',
        ),
      eyebrow: text('Small line above the headline.'),
      headline: text('Main heading. Words between *asterisks* are emphasized.'),
      lead: text('Paragraph under the headline.'),
      primaryButton: link.describe('Main button.'),
      whatsappButtonLabel: text(
        'Text of the button that opens WhatsApp. The number comes from the settings.',
      ),
      chips: z
        .array(text('One small badge under the buttons.'))
        .length(2)
        .describe('Two small badges, e.g. the free-shipping note.'),
      featuredProduct: text(
        'Handle of the product whose card sits on the picture (its file name in src/content/products/).',
      ).optional(),
      packshots: z
        .array(
          text(
            'Handle of one packshot: its file name in src/content/products/. The first is the large one; the second overlaps it.',
          ),
        )
        .min(1)
        .max(2)
        .optional()
        .describe(
          'Packshots of the producto variant: one or two products, in order. The lifestyle variant does not show them.',
        ),
      image: photo
        .describe('Large picture beside the headline (lifestyle variant).')
        .optional(),
    })
    .describe('Top banner of the home page.');

  const categories = section('categories')
    .extend(heading.shape)
    .extend({
      link: link.describe('Link beside the title.'),
      handles: z
        .array(
          text(
            'Handle of one category tile: its file name in src/content/categories/.',
          ),
        )
        .length(8)
        .describe('The eight category tiles, in order.'),
    })
    .describe('Category tiles.');

  const featured = section('featured')
    .extend(heading.shape)
    .extend({
      link: link.describe('Link beside the title.'),
    })
    .describe(
      'Featured products: the products flagged as featured in the catalog, at most eight.',
    );

  const howToOrder = section('howToOrder')
    .extend(heading.shape)
    .extend({
      steps: z
        .array(
          z
            .object({
              number: text('Number on the step, e.g. "01".'),
              title: text('Heading of the step.'),
              text: text('Paragraph of the step.'),
            })
            .describe('One step.'),
        )
        .length(4)
        .describe('The four steps, in order.'),
      button: z
        .object({
          label: text('Text of the button; it goes to the shop.'),
        })
        .describe('Button that starts an order.'),
    })
    .describe('How to order, in four steps.');

  const goals = section('goals')
    .extend(heading.shape)
    .extend({
      lead: text('Paragraph under the title.'),
      items: z
        .array(
          z
            .object({
              number: text('Number on the card, e.g. "01".'),
              title: text('Heading of the goal.'),
              text: text('Paragraph of the goal.'),
              image: photo.describe('Picture of the goal.').optional(),
              link: link.describe('Link to a category or to the shop.'),
            })
            .describe('One goal card.'),
        )
        .length(3)
        .describe('The three goal cards, in order.'),
    })
    .describe('Goals: three routes to choose from.');

  const combos = section('combos')
    .extend(heading.shape)
    .extend({
      lead: text('Paragraph under the title.'),
      link: link.describe('Link beside the title, to all the combos.'),
      buttonLabel: text(
        'Button of each combo card; it opens WhatsApp with an order for that combo.',
      ),
      orderTemplate: text(
        'One-line order that opens in WhatsApp. {title}, {sku} and {price} are filled in with the combo.',
      ),
    })
    .describe('Combos: the products flagged as combos.');

  const faq = section('faq')
    .extend(heading.shape)
    .extend({
      lead: text('Paragraph under the title.'),
      askLabel: text('Button under the questions; it opens WhatsApp.'),
      askMessage: text(
        'Text of the message that opens in WhatsApp with the question button.',
      ),
      items: z
        .array(
          z
            .object({
              question: text('Question.'),
              answer: text('Answer.'),
            })
            .describe('One question and its answer.'),
        )
        .length(3)
        .describe(
          'The three questions shown, in order. The first one is open.',
        ),
    })
    .describe('Frequently asked questions.');

  const offers = section('offers')
    .extend(heading.shape)
    .extend({
      lead: text('Paragraph under the title.'),
      fieldLabel: text('Label of the phone number field.'),
      placeholder: text('Example text inside the phone number field.'),
      buttonLabel: text('Button under the field.'),
      helper: text('Small note under the button.'),
      invalidMessage: text(
        'Message under the field when the number is not valid.',
      ),
    })
    .describe('Offers by WhatsApp: a phone number field and a button.');

  const social = section('social')
    .extend(heading.shape)
    .extend({
      lead: text('Paragraph under the title.'),
      instagram: z
        .object({
          followLabel: text('Text of the follow button.'),
          profileLabel: text('Text of the button that opens the profile.'),
          posts: z
            .array(
              z
                .object({
                  image: photo.describe('Picture of the post.').optional(),
                  video: z
                    .boolean()
                    .default(false)
                    .describe(
                      'Whether the post is a video; it gets a play mark.',
                    ),
                })
                .describe('One post tile.'),
            )
            .length(6)
            .describe('The six latest posts, in order.'),
        })
        .describe('Instagram card.'),
      tiktok: z
        .object({
          followLabel: text('Text of the follow button.'),
          fallbackLabel: text(
            'Link to the TikTok profile, shown when the embed is blocked.',
          ),
        })
        .describe('TikTok card.'),
    })
    .describe('Social networks: Instagram and TikTok.');

  return z
    .object({
      meta,
      sections: z
        .array(
          z.discriminatedUnion('type', [
            hero,
            categories,
            featured,
            howToOrder,
            goals,
            combos,
            faq,
            offers,
            social,
          ]),
        )
        .describe('The sections of the page, in page order.'),
    })
    .describe('Copy of the home page.');
}
