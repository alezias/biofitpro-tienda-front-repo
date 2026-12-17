/**
 * The contact form's rule: three required fields, then one WhatsApp link with the typed text.
 * Pure and browser-safe: the form's client script calls it with the settings that the component
 * writes into data attributes. The error texts stay in the page copy; this module only names the fields.
 */

import { whatsappTextUrl } from '../checkout/whatsapp';
import type { WhatsAppSettings } from '../settings/schema';
import { fill } from '../text';

export type ContactField = 'name' | 'phone' | 'message';

export type ContactRequest =
  | { ok: true; url: string }
  | { ok: false; missing: ContactField[] };

const FIELDS: readonly ContactField[] = ['name', 'phone', 'message'];

/**
 * Trims each field; a field that is empty after trimming is missing. When none is missing, the
 * contact template is filled with the trimmed values and sent to the store's number.
 */
export function contactRequest(
  input: Record<ContactField, string>,
  settings: Pick<WhatsAppSettings, 'phone' | 'contactTemplate'>,
): ContactRequest {
  const values: Record<ContactField, string> = {
    name: input.name.trim(),
    phone: input.phone.trim(),
    message: input.message.trim(),
  };
  const missing = FIELDS.filter((field) => values[field] === '');
  if (missing.length > 0) return { ok: false, missing };
  return {
    ok: true,
    url: whatsappTextUrl(
      settings.phone,
      fill(settings.contactTemplate, values),
    ),
  };
}
