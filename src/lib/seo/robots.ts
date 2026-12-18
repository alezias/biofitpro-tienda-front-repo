/**
 * The robots.txt of the site: every page may be crawled, and the sitemap is named by its absolute address,
 * which depends on the site address the build was given.
 */
export function robotsTxt(site: URL): string {
  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${new URL('/sitemap.xml', site).href}`,
    '',
  ].join('\n');
}
