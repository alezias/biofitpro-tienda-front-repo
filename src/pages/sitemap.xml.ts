// The sitemap: every address the build lists, from the same catalog as the pages.
import type { APIRoute } from 'astro';
import { listedCategories } from '../lib/catalog/listed-categories';
import { hasCombos } from '../lib/catalog/listing';
import { commerce } from '../lib/commerce';
import { getPage } from '../lib/pages';
import { homeAnchorsOf } from '../lib/pages/home-anchors';
import { routes } from '../lib/routes';
import { pagePaths, sitemapXml } from '../lib/seo/sitemap';
import { getSettings } from '../lib/settings';
import {
  footerHelpLinks,
  hiddenCategoryTitle,
  navLinks,
  type UnknownLink,
  unknownLinksError,
  unknownPageLinks,
} from '../lib/site/links';
import { linkWidthOf, menuTooLongError } from '../lib/site/menu-width';

export const GET: APIRoute = async ({ site }) => {
  if (!site)
    throw new Error('The sitemap needs the site address: set SITE_URL.');
  const [collections, products, header, footer, home] = await Promise.all([
    commerce.listCollections({ drafts: true }),
    commerce.listProducts(),
    getSettings('header'),
    getSettings('footer'),
    getPage('home'),
  ]);
  const visible = collections.filter((collection) => !collection.draft);
  const hidden = collections.filter((collection) => collection.draft);
  // The sitemap lists only the categories the lists show. The links are checked against every page the
  // build writes, so a category with no product on sale (its page stays) is no broken link.
  const paths = pagePaths(listedCategories(visible, products), products);
  // The links of the menu and of the help column must name a page the build writes. This runs once per
  // build, here, and not in the header or the footer: a half-typed address would blank every page of the
  // CMS preview. The search page is written too, though the sitemap leaves it out. The menu must also fit
  // one of the widths the header draws its links from; a menu that fits none stops the publish here too.
  const context = {
    withCombos: hasCombos(products),
    anchors: homeAnchorsOf(home),
  };
  const pages = [...pagePaths(visible, products), routes.search()];
  const menu = navLinks(header, context);
  const unknown: UnknownLink[] = [
    ...unknownPageLinks(menu, pages).map(
      (link): UnknownLink => ({
        list: 'menu',
        link,
        hiddenTitle: hiddenCategoryTitle(link, hidden),
      }),
    ),
    ...unknownPageLinks(footerHelpLinks(footer, context), pages).map(
      (link): UnknownLink => ({
        list: 'help',
        link,
        hiddenTitle: hiddenCategoryTitle(link, hidden),
      }),
    ),
  ];
  const problems: string[] = [];
  if (unknown.length > 0) problems.push(unknownLinksError(unknown));
  if (linkWidthOf(menu.map((link) => link.label)) === undefined)
    problems.push(menuTooLongError());
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return new Response(sitemapXml(site, paths), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
