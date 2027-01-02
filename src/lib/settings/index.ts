/**
 * Readers of the `settings` collection (src/content/settings/<kind>.yaml). Each call reads the entry
 * again, so a CMS preview that overlays a draft shows the draft on the next render. Components and
 * pages call these in their frontmatter; no other module reads the files.
 */
import { getEntry } from 'astro:content';
import { isPreviewBuild, isProductionBuild } from '../seo/preview';
import { fill } from '../text';
import type {
  ResolvedWhatsApp,
  Settings,
  SettingsKind,
  WhatsAppSettings,
} from './schema';
import { assertStoreValuesSet } from './store-value-texts';
import { type StoreValues, storeValues } from './values';
import {
  assertLiveStorePhone,
  resolveWhatsAppPhone,
  whatsAppPhoneForBuild,
} from './whatsapp-phone';

export { fillStore, type StoreValues } from './values';

/** Stops the build when a text of a page or settings file names a store value that is not set. */
export async function checkStoreValueTexts(
  file: string,
  data: unknown,
): Promise<void> {
  await assertStoreValuesSet(file, data, async () => {
    const store = (await getEntry('settings', 'store'))?.data;
    return store?.kind === 'store' ? store : undefined;
  });
}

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
  await checkStoreValueTexts(`src/content/settings/${kind}.yaml`, entry.data);
  return entry.data as Settings<K>;
}

/** The store settings. A live build stops when the store's phone, which the contact page shows, is the test number. */
export async function getStore(): Promise<Settings<'store'>> {
  const store = await getSettings('store');
  if (isProductionBuild()) assertLiveStorePhone(store.phone);
  return store;
}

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

/**
 * The WhatsApp settings with the store name filled into every text: the messages write `{store}`,
 * so a rebrand changes `name` in the site settings and nothing else. Only `{store}` is filled here;
 * the other placeholders ({ref}, {qty}, {threshold}...) stay for the module that builds each message,
 * which knows their values. Every reader of the messages gets the filled text. The number is the
 * resolved one: the WhatsApp settings' own, else the store's phone; a preview of a branch and the CMS preview
 * get the test number instead. It is the number the buttons send to, not the one a page shows. The test
 * number's own field is left out, so it never reaches the browser of the live site.
 */
export async function getWhatsApp(): Promise<ResolvedWhatsApp> {
  const { testPhone, ...whatsapp } = await getSettings('whatsapp');
  const { name } = await getSettings('site');
  const store = await getStore();
  const filled = Object.fromEntries(
    Object.entries(whatsapp).map(([key, value]) => [
      key,
      typeof value === 'string' ? fill(value, { store: name }) : value,
    ]),
  ) as typeof whatsapp;
  const production = isProductionBuild();
  return {
    ...filled,
    phone: whatsAppPhoneForBuild(
      resolveWhatsAppPhone(filled, store),
      testPhone,
      {
        preview:
          isPreviewBuild() ||
          (Boolean(import.meta.env.CMS_PREVIEW) && !production),
        production,
      },
    ),
  };
}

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
  /** Null when the store has no free shipping. */
  freeShippingThreshold: number | null;
  /** Empty when the store has none. */
  orderPrefix: string;
};

/** A new object on each call, so a script that edits it cannot change the parsed settings. */
export function whatsappForBrowser(
  whatsapp: ResolvedWhatsApp,
  store: Pick<Settings<'store'>, 'freeShippingThreshold' | 'orderPrefix'>,
): WhatsAppBrowserSettings {
  const { kind: _kind, ...values } = whatsapp;
  return {
    ...values,
    freeShippingThreshold: store.freeShippingThreshold ?? null,
    orderPrefix: store.orderPrefix ?? '',
  };
}
