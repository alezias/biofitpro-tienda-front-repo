/**
 * Makes the adapters of a config. Kept apart from the runtime in index.ts, which loads this file
 * only when the layer is on, so a page whose layer is off carries none of the three adapters.
 */
import type { Adapter, Page } from './adapter';
import type { AnalyticsConfig } from './config';
import { ga4Adapter } from './ga4';
import { metaAdapter } from './meta';
import { tiktokAdapter } from './tiktok';

/** The adapters of the services that have an ID, in a fixed order. */
export function adaptersFor(config: AnalyticsConfig, page: Page): Adapter[] {
  const adapters: Adapter[] = [];
  if (config.ga4Id) adapters.push(ga4Adapter(config.ga4Id, page));
  if (config.metaPixelId) adapters.push(metaAdapter(config.metaPixelId, page));
  if (config.tiktokPixelId)
    adapters.push(tiktokAdapter(config.tiktokPixelId, page));
  return adapters;
}
