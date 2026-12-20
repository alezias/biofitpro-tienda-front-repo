/**
 * The site's language and region, written once. Code constants, not CMS fields: editors should not
 * change them. Pure and browser-safe, so client scripts and server code read the same values.
 */

/**
 * The site's language, as a BCP 47 language tag. It is the value of the `lang` attribute of the page and
 * the locale of case mapping and sorting of names, so accents sort as Spanish does.
 */
export const LANGUAGE = 'es';

/** The site's region, as an ISO 3166 country code (Ecuador). */
export const REGION = 'EC';

/**
 * The locale prices are written in. It is deliberately not the site's own: `en-US` gives "$1,234.50",
 * where `es-EC` would give "$1.234,50", and the store's prices read the first way.
 */
export const MONEY_LOCALE = 'en-US';

/** The Open Graph locale, language and region joined with an underscore: "es_EC". */
export const OG_LOCALE = `${LANGUAGE}_${REGION}`;

/** The locale of times and dates the visitor reads, language and region joined with a hyphen: "es-EC". */
export const TIME_LOCALE = `${LANGUAGE}-${REGION}`;
