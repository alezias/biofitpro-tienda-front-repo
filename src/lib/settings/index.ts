/**
 * The settings the site reads, parsed once from their JSON files. Code imports these values, never the
 * JSON, so a file that breaks its schema fails the build instead of showing a broken value.
 */
import storeJson from '../../data/settings/store.json';
import whatsappJson from '../../data/settings/whatsapp.json';
import {
  type StoreSettings,
  storeSettingsSchema,
  type WhatsAppSettings,
  whatsappSettingsSchema,
} from './schema';

export const settings: StoreSettings = storeSettingsSchema.parse(storeJson);
export const whatsapp: WhatsAppSettings =
  whatsappSettingsSchema.parse(whatsappJson);

/** What the cart script needs, written by the layout into a data attribute (D4). */
export type WhatsAppBrowserSettings = WhatsAppSettings & {
  freeShippingThreshold: number;
};

/** A new object on each call, so a script that edits it cannot change the parsed settings. */
export function whatsappForBrowser(): WhatsAppBrowserSettings {
  return { ...whatsapp, freeShippingThreshold: settings.freeShippingThreshold };
}
