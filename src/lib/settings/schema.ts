/**
 * Schema of the `settings` collection: one YAML file per settings group in src/content/settings/
 * (see src/content.config.ts). The schema is a discriminated union on `kind`, so a CMS shows each
 * file the form of its group. Every field has a label (the schema `title`) and help (its description),
 * which the CMS reads; each exists in Spanish and English (../content-text.ts) and the schema is built
 * for one of them. The English help of each field is its explanation in docs/content-model.md.
 *
 * Each group's fields are in ./schemas/<group>.ts (named as its file in src/content/settings/); the
 * helpers they share are in ./shared.ts.
 */
import { z } from 'astro/zod';
import { DEFAULT_LANGUAGE, type Language } from '../content-text';
import { analyticsSchema } from './schemas/analytics';
import { announcementSchema } from './schemas/announcement';
import { cartSchema } from './schemas/cart';
import { footerSchema } from './schemas/footer';
import { headerSchema } from './schemas/header';
import { navDrawerSchema } from './schemas/nav-drawer';
import { productCardSchema } from './schemas/product-card';
import { searchSchema } from './schemas/search';
import { siteSchema } from './schemas/site';
import { storeSchema } from './schemas/store';
import { whatsappSchema } from './schemas/whatsapp';

export { phoneSchema } from './schemas/whatsapp';

/** Every settings group, in the language given. A file whose `kind` is not one of these is refused. */
export function settingsSchema(language: Language = DEFAULT_LANGUAGE) {
  return z.discriminatedUnion('kind', [
    storeSchema(language),
    whatsappSchema(language),
    siteSchema(language),
    announcementSchema(language),
    headerSchema(language),
    footerSchema(language),
    navDrawerSchema(language),
    cartSchema(language),
    productCardSchema(language),
    searchSchema(language),
    analyticsSchema(language),
  ]);
}

/** One settings file, as the collection holds it: any of the groups above. */
type SettingsData = z.infer<ReturnType<typeof settingsSchema>>;

/** The name of a settings group: the file name without its extension. */
export type SettingsKind = SettingsData['kind'];

/** The parsed settings of one group, `kind` included. */
export type Settings<K extends SettingsKind> = Extract<
  SettingsData,
  { kind: K }
>;

/** The WhatsApp settings as read by getWhatsApp(): the number is always there, as an empty text when none is set. */
export type ResolvedWhatsApp = Omit<
  Settings<'whatsapp'>,
  'phone' | 'testPhone'
> & {
  phone: string;
};

/** The WhatsApp settings without their `kind`, as the checkout code takes them. */
export type WhatsAppSettings = Omit<ResolvedWhatsApp, 'kind'>;
