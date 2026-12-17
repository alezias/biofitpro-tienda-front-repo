/**
 * Schema of the `pages` collection: one YAML file per page in src/content/pages/, all in
 * one collection whose schema is a discriminated union on `template` (see src/content.config.ts).
 * `template` names the page a file is the copy of, so each file gets that page's typed form
 * in a CMS. By convention the file name equals its `template`.
 *
 * Fields ending in `Html` are injected with set:html (they contain links/markup).
 * Strings with `{n}` or `{title}` are templates filled in by the page (see ./index.ts).
 * Each field's .describe() text is its explanation in docs/content-model.md (the master glossary).
 */
import { z } from 'astro/zod';

type ImageField = z.ZodType<{ src: string } | string>;

/** A text field with its explanation. */
const text = (description: string) => z.string().describe(description);

const link = z
  .object({
    label: text('Text of the link or button.'),
    href: text('Where it goes: a path on the site (/about) or a full URL.'),
  })
  .describe('A link or button.');
const meta = z
  .object({
    title: text(
      'Browser tab and search-result title. Empty: the site default.',
    ).optional(),
    description: text(
      'Search-result and link-preview text. Empty: the site default.',
    ).optional(),
  })
  .describe('Search engines and link previews.');
const textBlock = z.object({
  title: text('Heading.'),
  text: text('Paragraph.'),
});
const legalSections = z
  .array(z.object({ h: text('Section heading.'), p: text('Section text.') }))
  .describe('The sections of the document, in order.');

export function pageSchemas(image: () => ImageField) {
  const picture = z
    .object({
      src: image().describe('An image file under src/assets/.'),
      alt: z
        .string()
        .default('')
        .describe('Text that describes the image for screen readers.'),
    })
    .describe('An image.');

  const home = z.object({
    meta,
    hero: z
      .object({
        title: text('Main heading of the home page.'),
        text: text('Paragraph under the heading.'),
        ctaPrimary: link.describe('Main button.'),
        ctaSecondary: link.describe('Second button.'),
        note: text('Small print under the buttons.'),
        image: picture.describe('Large picture beside the heading.'),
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

  const collection = z.object({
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

  const product = z.object({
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

  const about = z.object({
    meta,
    hero: z
      .object({
        title: text('Main heading.'),
        paragraphs: z
          .array(z.string())
          .describe('Paragraphs under the heading.'),
        image: picture.describe('Picture beside the text.'),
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

  const contacts = z.object({
    meta,
    title: text('Main heading.'),
    text: text('Paragraph under the heading.'),
    cards: z
      .object({
        email: z
          .object({
            title: text('Card heading.'),
            address: text('Email address.'),
            note: text('Small print.'),
          })
          .describe('Email card.'),
        warehouse: z
          .object({
            title: text('Card heading.'),
            lines: z.array(z.string()).describe('Address lines.'),
          })
          .describe('Address card.'),
        elsewhere: z
          .object({
            title: text('Card heading.'),
            links: z.array(link).describe('Social and other links.'),
          })
          .describe('Links card.'),
      })
      .describe('Contact cards.'),
    form: z
      .object({
        nameLabel: text('Name field label.'),
        namePlaceholder: text('Name field example text.'),
        emailLabel: text('Email field label.'),
        emailPlaceholder: text('Email field example text.'),
        messageLabel: text('Message field label.'),
        messagePlaceholder: text('Message field example text.'),
        submitLabel: text('Send button.'),
        demoNote: text('Note under the form.'),
      })
      .describe('Contact form.'),
  });

  const faq = z.object({
    meta,
    title: text('Main heading.'),
    introHtml: text('Paragraph under the heading; may contain HTML links.'),
    items: z
      .array(z.object({ q: text('Question.'), a: text('Answer.') }))
      .describe('Questions and answers.'),
  });

  const authPanel = z.object({
    title: text('Heading.'),
    sub: text('Line under the heading.'),
    submit: text('Button.'),
    demoNote: text('Note under the button.'),
  });
  const account = z.object({
    meta,
    tabs: z
      .object({ login: text('Sign-in tab.'), register: text('Sign-up tab.') })
      .describe('Tab names.'),
    login: authPanel.describe('Sign-in panel.'),
    register: authPanel.describe('Sign-up panel.'),
    fields: z
      .object({
        nameLabel: text('Name field label.'),
        namePlaceholder: text('Name field example text.'),
        emailLabel: text('Email field label.'),
        emailPlaceholder: text('Email field example text.'),
        passwordLabel: text('Password field label.'),
        passwordPlaceholder: text('Password field example text.'),
        remember: text('"Remember me" checkbox.'),
        forgot: text('"Forgot password" link.'),
      })
      .describe('Form field texts, shared by both panels.'),
    pageNote: text('Note at the bottom of the page.'),
  });

  const favorites = z.object({
    meta,
    title: text('Main heading.'),
    subEmpty: text('Line under the heading when nothing is saved.'),
    empty: z
      .object({
        icon: text('Emoji or symbol.'),
        title: text('Heading.'),
        text: text('Paragraph.'),
        cta: link.describe('Button.'),
      })
      .describe('Shown when nothing is saved.'),
    subCountOne: text(
      'Line under the heading for one saved product; {n} is the number.',
    ),
    subCountMany: text(
      'Line under the heading for several saved products; {n} is the number.',
    ),
    ariaRemove: text(
      'Screen-reader text of the remove button; {title} is the product name.',
    ),
  });

  const notFound = z.object({
    meta,
    title: text('Main heading.'),
    text: text('Paragraph.'),
    ctaPrimary: link.describe('Main button.'),
    ctaSecondary: link.describe('Second button.'),
  });

  const legal = z.object({
    meta,
    title: text('Main heading.'),
    updated: text('"Last updated" line.'),
    sections: legalSections,
  });

  // Keys are the file names in src/content/pages/ (and the names getPage() takes).
  return {
    home,
    collection,
    product,
    about,
    contacts,
    faq,
    account,
    favorites,
    'not-found': notFound,
    privacy: legal,
    terms: legal,
  };
}

const template = <N extends string>(name: N) =>
  z
    .literal(name)
    .describe(
      'Which page this file is the copy of. Set when the file is created; do not change it.',
    );

/** The `pages` collection's schema: one branch per page, picked by `template`. */
export function pagesSchema(image: () => ImageField) {
  const p = pageSchemas(image);
  return z.discriminatedUnion('template', [
    p.home.extend({ template: template('home') }),
    p.collection.extend({ template: template('collection') }),
    p.product.extend({ template: template('product') }),
    p.about.extend({ template: template('about') }),
    p.contacts.extend({ template: template('contacts') }),
    p.faq.extend({ template: template('faq') }),
    p.account.extend({ template: template('account') }),
    p.favorites.extend({ template: template('favorites') }),
    p['not-found'].extend({ template: template('not-found') }),
    p.privacy.extend({ template: template('privacy') }),
    p.terms.extend({ template: template('terms') }),
  ]);
}
