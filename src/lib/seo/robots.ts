/**
 * The robots.txt of the site: every page may be crawled, and the sitemap is named by its absolute address,
 * which depends on the site address the build was given. A preview build asks crawlers to stay away from every page.
 */
export function robotsTxt(site: URL, preview = false): string {
  if (preview) return ['User-agent: *', 'Disallow: /', ''].join('\n');
  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${new URL('/sitemap.xml', site).href}`,
    '',
  ].join('\n');
}
