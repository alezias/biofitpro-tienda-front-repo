/** The `contacts` page (Contacto): src/content/pages/contacts.yaml. */
import { z } from 'astro/zod';
import { meta, text } from '../shared';

const card = (description: string) =>
  z
    .object({
      label: text('Card label, shown in small capitals.'),
      helper: text('Small line under the value.'),
    })
    .describe(description);

export const contactsSchema = () =>
  z.object({
    meta,
    eyebrow: text('Small label above the heading.'),
    headline: text(
      'Main heading. A phrase in single asterisks is shown in the accent color.',
    ),
    lead: text('Paragraph under the heading.'),
    cards: z
      .object({
        whatsapp: z
          .object({
            label: text('Card label, shown in small capitals.'),
            helper: text('Small line under the value.'),
            prefill: text(
              'Text the WhatsApp link opens with. Placeholder: {store}, the store name.',
            ),
          })
          .describe(
            'WhatsApp card, highlighted. The number and link come from the settings.',
          ),
        phone: card(
          'Phone card. The number and the tel: link come from the settings.',
        ),
        address: z
          .object({
            label: text('Card label, shown in small capitals.'),
          })
          .describe(
            'Address card. The address and city come from the settings.',
          ),
        hours: card('Opening hours card. The hours come from the settings.'),
        tiktok: card(
          'TikTok card. The handle and link come from the settings.',
        ),
        instagram: card(
          'Instagram card. The handle and link come from the settings.',
        ),
      })
      .describe('Labels and helper texts of the six contact cards.'),
    form: z
      .object({
        title: text('Heading above the form.'),
        nameLabel: text('Name field label.'),
        namePlaceholder: text('Name field example text.'),
        phoneLabel: text('WhatsApp number field label.'),
        phonePlaceholder: text('WhatsApp number field example text.'),
        messageLabel: text('Message field label.'),
        messagePlaceholder: text('Message field example text.'),
        submitLabel: text('Button that opens WhatsApp with the message.'),
        note: text('Note under the button.'),
        errors: z
          .object({
            name: text('Shown when the name is empty.'),
            phone: text('Shown when the WhatsApp number is empty.'),
            message: text('Shown when the message is empty.'),
          })
          .describe('Messages for required fields left empty.'),
      })
      .describe('Contact form.'),
    map: z
      .object({
        title: text('Title of the map frame, read by screen readers.'),
        fallback: text(
          'Text on the placeholder behind the map, shown while it loads or if it is blocked.',
        ),
        directions: text(
          'Label of the button under the map that opens the address in Google Maps in a new tab.',
        ),
      })
      .describe('Map of the store.'),
  });
