/**
 * The business values copy may name by placeholder. Each lives once, in the settings: the store name
 * in `site`, the free-shipping threshold and the card surcharge in `store`. Copy writes `{store}`,
 * `{threshold}` or `{surcharge}`, and fillStore() puts the values in when the page renders.
 */
import { thresholdText } from '../checkout/shipping';
import { fill } from '../text';
import type { Settings } from './schema';

/** The placeholder values, already formatted for copy: "BioFitPro", "$30", "6". */
export interface StoreValues {
  readonly store: string;
  readonly threshold: string;
  readonly surcharge: string;
}

export function storeValues(
  site: Pick<Settings<'site'>, 'name'>,
  store: Pick<Settings<'store'>, 'freeShippingThreshold' | 'cardSurchargePct'>,
): StoreValues {
  return {
    store: site.name,
    threshold: thresholdText(store.freeShippingThreshold),
    surcharge: String(store.cardSurchargePct),
  };
}

/**
 * Fills `{store}`, `{threshold}` and `{surcharge}` in copy, plus any `extra` placeholders (such as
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
