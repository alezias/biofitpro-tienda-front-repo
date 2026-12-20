/**
 * Readers of the `settings` collection (src/content/settings/<kind>.yaml). Each call reads the entry
 * again, so a CMS preview that overlays a draft shows the draft on the next render. Components and
 * pages call these in their frontmatter; no other module reads the files.
 */
import { getEntry } from 'astro:content';
import type { Settings, SettingsKind, WhatsAppSettings } from './schema';
import { type StoreValues, storeValues } from './values';

export { fillStore, type StoreValues } from './values';

/** Loads the settings of one group: src/content/settings/<kind>.yaml, whose `kind` must be <kind>. */
export async function getSettings<K extends SettingsKind>(
  kind: K,
): Promise<Settings<K>> {
  const entry = await getEntry('settings', kind);
  if (!entry)
    throw new Error(`Missing settings: src/content/settings/${kind}.yaml`);
  if (entry.data.kind !== kind) {
    throw new Error(
      `src/content/settings/${kind}.yaml has kind "${entry.data.kind}"; it must be "${kind}".`,
    );
  }
  return entry.data as Settings<K>;
}

export const getStore = () => getSettings('store');

/**
 * The analytics settings. Every field is optional and the file itself may be missing (a content
 * repository from before the layer): the layer is then off, so this never throws.
 */
export async function getAnalytics(): Promise<Settings<'analytics'>> {
  const entry = await getEntry('settings', 'analytics');
  const data = entry?.data;
  return data?.kind === 'analytics'
    ? data
    : { kind: 'analytics', consentRequired: false };
}
export const getWhatsApp = () => getSettings('whatsapp');

/** The values copy names by placeholder ({store}, {threshold}, {surcharge}), read for this render. */
export async function getStoreValues(): Promise<StoreValues> {
  return storeValues(await getSettings('site'), await getStore());
}

/** The values of a settings entry without its `kind`: what a payload for the browser carries. */
export function valuesOf<K extends SettingsKind>(
  settings: Settings<K>,
): Omit<Settings<K>, 'kind'> {
  const { kind: _kind, ...values } = settings;
  return values;
}

/** What the cart script needs, written by the layout into a data attribute (D4). */
export type WhatsAppBrowserSettings = WhatsAppSettings & {
  freeShippingThreshold: number;
};

/** A new object on each call, so a script that edits it cannot change the parsed settings. */
export function whatsappForBrowser(
  whatsapp: Settings<'whatsapp'>,
  store: Pick<Settings<'store'>, 'freeShippingThreshold'>,
): WhatsAppBrowserSettings {
  return {
    ...valuesOf(whatsapp),
    freeShippingThreshold: store.freeShippingThreshold,
  };
}
