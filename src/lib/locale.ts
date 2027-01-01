/**
 * The market the store sells in, written once: the language, the country, the currency, how prices and
 * the local phone number are written. A store in another market changes this file. Code constants, not
 * CMS fields: editors should not change them. Pure and browser-safe, so client scripts and server code
 * read the same values.
 */

/**
 * The site's language, as a BCP 47 language tag. It is the value of the `lang` attribute of the page and
 * the locale of case mapping and sorting of names, so accents sort as Spanish does.
 */
export const LANGUAGE = 'es';

/** The site's region, as an ISO 3166 country code (Ecuador). */
export const REGION = 'EC';

/** The currency of every price, as an ISO 4217 code. */
export const CURRENCY = 'USD';

/** The sign written before an amount in copy and on the cards: "$" for dollars. */
export const CURRENCY_SIGN = '$';

/**
 * The locale prices are written in. It is deliberately not the site's own: `en-US` gives "$1,234.50",
 * where `es-EC` would give "$1.234,50", and the store's prices read the first way.
 */
export const MONEY_LOCALE = 'en-US';

/** The country calling code that starts a phone number written for WhatsApp (Ecuador: 593). */
export const PHONE_CODE = '593';

/** How many digits follow the country code in a local number (Ecuador: 9). */
export const PHONE_LOCAL_DIGITS = 9;

/** What a local number starts with in place of the country code (Ecuador: 0). */
export const PHONE_TRUNK = '0';

/** The Open Graph locale, language and region joined with an underscore: "es_EC". */
export const OG_LOCALE = `${LANGUAGE}_${REGION}`;

/** The locale of times and dates the visitor reads, language and region joined with a hyphen: "es-EC". */
export const TIME_LOCALE = `${LANGUAGE}-${REGION}`;
