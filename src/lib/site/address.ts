/**
 * The addresses a menu or help link may take, and which of them open in a new tab. Pure, with no imports, so
 * the settings schemas can check an address without an import cycle through the links module.
 */

/** True for a full https:// address. Such a link opens in a new tab. */
export function isExternalLink(href: string): boolean {
  return href.startsWith('https://');
}

const HTTPS_ADDRESS = /^https:\/\/[^\s\\]+$/;

/**
 * Whether an address is one a link may take: a path of the site (one slash, then the path, as /nosotros/)
 * or a full https:// address. A space, a backslash or a protocol-relative `//` is refused.
 */
export function isSiteAddress(href: string): boolean {
  if (href.startsWith('/')) {
    return !href.startsWith('//') && !/[\s\\]/.test(href);
  }
  if (!HTTPS_ADDRESS.test(href)) return false;
  try {
    new URL(href);
    return true;
  } catch {
    return false;
  }
}
