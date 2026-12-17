/** The `contacts` page (Contacto): src/content/pages/contacts.yaml. */
import { z } from 'astro/zod';
import { link, meta, text } from '../shared';

export const contactsSchema = () =>
  z.object({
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
