/**
 * What the layer needs to start: which services have an ID, and whether consent is asked first.
 * The layout builds it at build time from the analytics settings and the ANALYTICS switch, and
 * writes it into <body> (data-analytics); the browser reads it back here. Both sides check every
 * ID against its pattern, so a bad value in a file or an attribute switches that service off.
 */
import {
  GA4_ID_PATTERN,
  META_PIXEL_ID_PATTERN,
  TIKTOK_PIXEL_ID_PATTERN,
} from './ids';

export interface AnalyticsConfig {
  ga4Id?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
  consentRequired: boolean;
}

/** The settings fields the config is built from (the file may leave any of them out). */
export interface AnalyticsSettingsValues {
  ga4Id?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
  consentRequired?: boolean;
}

const ID_FIELDS = [
  ['ga4Id', GA4_ID_PATTERN],
  ['metaPixelId', META_PIXEL_ID_PATTERN],
  ['tiktokPixelId', TIKTOK_PIXEL_ID_PATTERN],
] as const;

/** The config of the given values: only the IDs that match their pattern, and none at all when no ID is left. */
function configOf(
  values: Readonly<Record<string, unknown>>,
): AnalyticsConfig | undefined {
  const config: AnalyticsConfig = {
    consentRequired: values.consentRequired === true,
  };
  let services = 0;
  for (const [field, pattern] of ID_FIELDS) {
    const id = values[field];
    if (typeof id === 'string' && pattern.test(id)) {
      config[field] = id;
      services += 1;
    }
  }
  return services > 0 ? config : undefined;
}

/**
 * The config of a build: undefined (the layer is off) unless the switch is on and at least one
 * service has a valid ID. An empty ID, as a cleared form field leaves, is no ID.
 */
export function analyticsConfigFor(
  settings: AnalyticsSettingsValues,
  switchOn: boolean,
): AnalyticsConfig | undefined {
  return switchOn ? configOf({ ...settings }) : undefined;
}

/** The config of data-analytics; undefined when the attribute is missing, is not JSON, or holds no valid ID. */
export function parseAnalyticsConfig(
  text: string | undefined,
): AnalyticsConfig | undefined {
  if (text === undefined) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return undefined;
  return configOf(value as Record<string, unknown>);
}
