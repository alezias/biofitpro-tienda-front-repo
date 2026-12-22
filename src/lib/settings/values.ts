/**
 * The business values copy may name by placeholder. Each lives once, in the settings: the store name
 * in `site`, the city line, the free-shipping threshold and the card surcharge in `store`. Copy writes
 * `{store}`, `{city}`, `{threshold}` or `{surcharge}`, and fillStore() puts the values in when the page
 * renders. `{city}` is the store's city line as it shows on the site ("Quito, Ecuador"), not the
 * `locality` that only feeds the structured data.
 */
import { thresholdText } from '../money';
import { fill } from '../text';
import type { Settings } from './schema';

/** The placeholder values, already formatted for copy: "BioFitPro", "Quito, Ecuador", "$30", "6". */
export interface StoreValues {
  readonly store: string;
  readonly city: string;
  readonly threshold: string;
  readonly surcharge: string;
}

/**
 * The placeholders fillStore() fills: one key for each value of StoreValues, so a value added there must be
 * added here too. The shipped copy that goes into a WhatsApp message is checked against these names.
 */
export const STORE_PLACEHOLDERS: Readonly<Record<keyof StoreValues, true>> = {
  store: true,
  city: true,
  threshold: true,
  surcharge: true,
};

export function storeValues(
  site: Pick<Settings<'site'>, 'name'>,
  store: Pick<
    Settings<'store'>,
    'city' | 'freeShippingThreshold' | 'cardSurchargePct'
  >,
): StoreValues {
  return {
    store: site.name,
    city: store.city,
    threshold: thresholdText(store.freeShippingThreshold),
    surcharge: String(store.cardSurchargePct),
  };
}

/**
 * Fills `{store}`, `{city}`, `{threshold}` and `{surcharge}` in copy, plus any `extra` placeholders (such as
 * `{year}`). The business values win over an `extra` of the same name, so copy cannot shadow them.
 * Other placeholders stay as they are, for a later fill().
 */
export function fillStore(
  text: string,
  values: StoreValues,
  extra: Readonly<Record<string, string | number>> = {},
): string {
  return fill(text, { ...extra, ...values });
}
