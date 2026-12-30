// The sitemap: every address the build writes, from the same catalog as the pages.
import type { APIRoute } from 'astro';
import { hasCombos } from '../lib/catalog/listing';
import { commerce } from '../lib/commerce';
import { getPage } from '../lib/pages';
import { questionAnchorsOf } from '../lib/pages/question-anchors';
import { routes } from '../lib/routes';
import { sitemapPaths, sitemapXml } from '../lib/seo/sitemap';
import { getSettings } from '../lib/settings';
import {
  footerHelpLinks,
  navLinks,
  type UnknownLink,
  unknownLinksError,
  unknownPageLinks,
} from '../lib/site/links';

export const GET: APIRoute = async ({ site }) => {
  if (!site)
    throw new Error('The sitemap needs the site address: set SITE_URL.');
  const [collections, products, header, footer, home] = await Promise.all([
    commerce.listCollections(),
    commerce.listProducts(),
    getSettings('header'),
    getSettings('footer'),
    getPage('home'),
  ]);
  const paths = sitemapPaths(collections, products);
  // The links of the menu and of the help column must name a page the build writes. This runs once per
  // build, here, and not in the header or the footer: a half-typed address would blank every page of the
  // CMS preview. The search page is written too, though the sitemap leaves it out.
  const context = {
    withCombos: hasCombos(products),
    questions: questionAnchorsOf(home),
  };
  const pages = [...paths, routes.search()];
  const unknown: UnknownLink[] = [
    ...unknownPageLinks(navLinks(header, context), pages).map(
      (link): UnknownLink => ({ list: 'menu', link }),
    ),
    ...unknownPageLinks(footerHelpLinks(footer, context), pages).map(
      (link): UnknownLink => ({ list: 'help', link }),
    ),
  ];
  if (unknown.length > 0) throw new Error(unknownLinksError(unknown));
  return new Response(sitemapXml(site, paths), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
