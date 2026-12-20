/**
 * The shape of each service's ID. The settings schema and the browser both check an ID against
 * these, because the ID ends up inside a script address and a script call: only these characters
 * may reach them.
 */

/** GA4 measurement ID: "G-" and capital letters or digits, e.g. G-ABC123XYZ9. */
export const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,14}$/;

/** Meta Pixel ID: digits only, 15 or 16 of them in practice. */
export const META_PIXEL_ID_PATTERN = /^\d{10,20}$/;

/** TikTok Pixel ID: capital letters and digits, 20 of them in practice. */
export const TIKTOK_PIXEL_ID_PATTERN = /^[A-Z0-9]{10,30}$/;
