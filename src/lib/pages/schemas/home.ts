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
      .describe(
        'Hide the section without deleting its copy. The footer and help links go to the anchor "preguntas": hiding the section that has it leaves them pointing at nothing.',
      ),
    anchor: z
      .string()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Use lowercase letters, digits and single hyphens.',
      )
      .optional()
      .describe(
        'Name of the section in a link (/#name): lowercase letters, digits and hyphens. Each anchor is used once on the page. The footer and help links go to "preguntas", so keep it on the questions section.',
      ),
  });

interface SectionIssue {
  message: string;
  path: (string | number)[];
}

/**
 * Rules across the fields of a section or across sections: an anchor is used once on the page (a
 * second one would make /#name ambiguous), and the producto hero needs its packshots.
 */
function sectionIssues(
  sections: readonly {
    type: string;
    anchor?: string | undefined;
    variant?: string;
    packshots?: readonly string[] | undefined;
  }[],
): SectionIssue[] {
  const issues: SectionIssue[] = [];
  const seen = new Set<string>();
  sections.forEach((section, index) => {
    if (section.anchor !== undefined) {
      if (seen.has(section.anchor)) {
        issues.push({
          message: `The anchor "${section.anchor}" is already used by another section; each anchor is used once.`,
          path: [index, 'anchor'],
        });
      }
      seen.add(section.anchor);
    }
    if (
      section.type === 'hero' &&
      section.variant === 'producto' &&
      section.packshots === undefined
    ) {
      issues.push({
        message:
          'The producto hero needs one or two packshots: add product handles under packshots.',
        path: [index, 'packshots'],
      });
    }
  });
  return issues;
}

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
        .array(
          text(
            'One small badge under the buttons. Placeholders: {threshold}, {surcharge}, {store}.',
          ),
        )
        .min(1)
        .max(3)
        .describe(
          'One to three small badges, e.g. the free-shipping note. The first gets a truck, the others a check.',
        ),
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
          'Packshots of the producto variant: one or two products, in order. Required by that variant; the lifestyle variant does not show them.',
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
        .min(4)
        .max(12)
        .describe(
          'Four to twelve category tiles, in order: four to a row, two on the phone.',
        ),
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
              text: text(
                'Paragraph of the step. Placeholders: {threshold}, {surcharge}, {store}.',
              ),
            })
            .describe('One step.'),
        )
        .min(3)
        .max(5)
        .describe(
          'Three to five steps, in order, side by side on wide screens.',
        ),
      button: z
        .object({
          label: text('Text of the button; it goes to the shop.'),
        })
        .describe('Button that starts an order.'),
    })
    .describe('How to order, in three to five steps.');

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
        .min(1)
        .max(4)
        .describe('One to four goal cards, in order.'),
    })
    .describe('Goals: routes to choose from.');

  const combos = section('combos')
    .extend(heading.shape)
    .extend({
      lead: text('Paragraph under the title.'),
      link: link.describe('Link beside the title, to all the combos.'),
      buttonLabel: text(
        'Button of each combo card; it opens WhatsApp with an order for that combo.',
      ),
      orderTemplate: text(
        'One-line order that opens in WhatsApp. {title}, {price} and {sku} are filled in with the combo, and {store} with the store name. The code goes last, in brackets, without the word SKU.',
      ),
    })
    .describe(
      'Combos: the products flagged as combos. The section shows at most 3, in catalog order; the rest are only in the shop.',
    );

  const faq = section('faq')
    .extend(heading.shape)
    .extend({
      lead: text(
        'Paragraph under the title. Placeholders: {threshold}, {surcharge}, {store}.',
      ),
      askLabel: text('Button under the questions; it opens WhatsApp.'),
      askMessage: text(
        'Text of the message that opens in WhatsApp with the question button. Placeholder: {store}.',
      ),
      items: z
        .array(
          z
            .object({
              question: text('Question.'),
              answer: text(
                'Answer. Placeholders: {threshold}, {surcharge}, {store}.',
              ),
            })
            .describe('One question and its answer.'),
        )
        .min(1)
        .max(12)
        .describe('One to twelve questions, in order. The first one is open.'),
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
          name: text('Name of the network on the card, e.g. "Instagram".'),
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
            .min(3)
            .max(9)
            .describe('Three to nine latest posts, in order, three to a row.'),
        })
        .describe('Instagram card.'),
      tiktok: z
        .object({
          name: text('Name of the network on the card, e.g. "TikTok".'),
          followLabel: text('Text of the follow button.'),
          fallbackLabel: text(
            'Link to the TikTok profile, shown when the embed is blocked.',
          ),
          snapshots: z
            .object({
              mobile: photo
                .describe(
                  'Screenshot of the TikTok widget in its narrow layout, for phones and for cards narrower than about 520 px. To change it, replace the file src/assets/site/tiktok/widget-mobile.png (same name, no edit here) or pick another image.',
                )
                .optional(),
              desktop: photo
                .describe(
                  'Screenshot of the TikTok widget in its wide layout, for cards 520 px wide or more (large phones in landscape, tablets, wide screens). To change it, replace the file src/assets/site/tiktok/widget-desktop.png (same name, no edit here) or pick another image.',
                )
                .optional(),
            })
            .default({})
            .describe(
              'Screenshots of the TikTok widget, shown in the card until the live embed has loaded so the swap is hardly noticed. A width with no screenshot shows the video covers instead. The numbers in a screenshot go stale: the live embed shows the real ones.',
            ),
          covers: z
            .array(photo.describe('Cover of one TikTok video.'))
            .max(6)
            .default([])
            .describe(
              'Up to six video covers, shown in the card until the TikTok embed has loaded, for any width that has no screenshot; empty tiles take the place of any missing.',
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
        .superRefine((sections, ctx) => {
          for (const issue of sectionIssues(sections)) {
            ctx.addIssue({ code: 'custom', ...issue });
          }
        })
        .describe('The sections of the page, in page order.'),
    })
    .describe('Copy of the home page.');
}
