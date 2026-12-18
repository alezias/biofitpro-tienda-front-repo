// The sitemap: every address the build writes, from the same catalog as the pages.
import type { APIRoute } from 'astro';
import { commerce } from '../lib/commerce';
import { sitemapPaths, sitemapXml } from '../lib/seo/sitemap';

export const GET: APIRoute = async ({ site }) => {
  if (!site)
    throw new Error('The sitemap needs the site address: set SITE_URL.');
  const [collections, products] = await Promise.all([
    commerce.listCollections(),
    commerce.listProducts(),
  ]);
  return new Response(sitemapXml(site, sitemapPaths(collections, products)), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
