// robots.txt is an endpoint, not a static file, so the sitemap address follows the site address of the build.
import type { APIRoute } from 'astro';
import { isPreviewBuild } from '../lib/seo/preview';
import { robotsTxt } from '../lib/seo/robots';

export const GET: APIRoute = ({ site }) => {
  if (!site)
    throw new Error('robots.txt needs the site address: set SITE_URL.');
  return new Response(robotsTxt(site, isPreviewBuild()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
