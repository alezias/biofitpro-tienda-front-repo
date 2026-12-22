/**
 * The contact form's rule: the message is required and the name is optional, then one WhatsApp
 * link with the typed text. No phone number is asked: the store already sees the sender's number
 * when the message arrives. Pure and browser-safe: the form's client script calls it with the
 * settings that the component writes into data attributes. The error text stays in the page copy;
 * this module only names the fields.
 */

import { whatsappTextUrl } from '../checkout/whatsapp';
import type { WhatsAppSettings } from '../settings/schema';
import { fill } from '../text';

export type ContactField = 'name' | 'message';

export type ContactRequest =
  | { ok: true; url: string }
  | { ok: false; missing: ContactField[] };

/** The fields a person has to fill in; the name may stay empty. */
const REQUIRED: readonly ContactField[] = ['message'];

/**
 * Trims each field; a required field that is empty after trimming is missing. When none is missing,
 * the template is filled with the trimmed values and sent to the store's number: the one with the
 * name when a name was typed, the one without it otherwise.
 */
export function contactRequest(
  input: Record<ContactField, string>,
  settings: Pick<
    WhatsAppSettings,
    'phone' | 'contactTemplate' | 'contactTemplateNoName'
  >,
): ContactRequest {
  const values: Record<ContactField, string> = {
    name: input.name.trim(),
    message: input.message.trim(),
  };
  const missing = REQUIRED.filter((field) => values[field] === '');
  if (missing.length > 0) return { ok: false, missing };
  const template =
    values.name === ''
      ? settings.contactTemplateNoName
      : settings.contactTemplate;
  return {
    ok: true,
    url: whatsappTextUrl(settings.phone, fill(template, values)),
  };
}
