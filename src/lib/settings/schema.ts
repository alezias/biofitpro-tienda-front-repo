/**
 * Schemas for the settings files in src/data/settings/. The JSON is read by code, so each file is
 * parsed here before any value is used. The types are inferred from the schemas, not written twice.
 */
import { z } from 'astro/zod';

/** Links and the map go into href and iframe src, and the CMS edits them: only https is allowed. */
const httpsUrl = z.url({ protocol: /^https$/ });

const social = z.object({
  handle: z.string().min(1),
  url: httpsUrl,
});

export const storeSettingsSchema = z.object({
  city: z.string().min(1),
  address: z.string().min(1),
  hours: z.string().min(1),
  tiktok: social,
  instagram: social,
  linktree: httpsUrl,
  freeShippingThreshold: z.number().nonnegative(),
  cardSurchargePct: z.number().nonnegative(),
  healthDisclaimer: z.string().min(1),
  mapEmbedUrl: httpsUrl,
});

export type StoreSettings = z.infer<typeof storeSettingsSchema>;

/** Digits only, country code first. 8 to 15 digits is the E.164 range, so 15 is the top. */
export const phoneSchema = z.string().regex(/^\d{8,15}$/);

export const whatsappSettingsSchema = z.object({
  phone: phoneSchema,
  header: z.string().min(1),
  /** Opening text of the WhatsApp button on the home page. No placeholders. */
  greetingTemplate: z.string().min(1),
  lineTemplate: z.string().min(1),
  lineTemplateNoVariant: z.string().min(1),
  totalTemplate: z.string().min(1),
  shippingFreeNote: z.string().min(1),
  shippingPendingNote: z.string().min(1),
  contactTemplate: z.string().min(1),
  offersTemplate: z.string().min(1),
  /** May be empty: the message then ends with the total. */
  footer: z.string(),
  missingPhoneMessage: z.string().min(1),
});

export type WhatsAppSettings = z.infer<typeof whatsappSettingsSchema>;
