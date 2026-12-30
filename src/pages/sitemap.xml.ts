// The sitemap: every address the build lists, from the same catalog as the pages. It also runs the publish
// checks of the links (docs/content-model.md, "Links in the menus"), once per build.
import type { APIRoute } from 'astro';
import { listedCategories } from '../lib/catalog/listed-categories';
import { hasCombos } from '../lib/catalog/listing';
import { commerce } from '../lib/commerce';
import { PAGE_DOCUMENTS } from '../lib/fixed-set-loader';
import { listInfoPages } from '../lib/info';
import { getPage } from '../lib/pages';
import {
  type CopyDocument,
  copyLinkProblems,
  copyLinksError,
  textLinkProblems,
} from '../lib/pages/catalog-links';
import { homeAnchorsOf } from '../lib/pages/home-anchors';
import { routes } from '../lib/routes';
import { pagePaths, sitemapXml } from '../lib/seo/sitemap';
import { getSettings } from '../lib/settings';
import {
  footerHelpLinks,
  hiddenCategoryTitle,
  hiddenInfoTitle,
  navLinks,
  type UnknownLink,
  unknownLinksError,
  unknownPageLinks,
} from '../lib/site/links';
import { linkWidthOf, menuTooLongError } from '../lib/site/menu-width';
import { plainHeading } from '../lib/text';

export const GET: APIRoute = async ({ site }) => {
  if (!site)
    throw new Error('The sitemap needs the site address: set SITE_URL.');
  const [collections, allProducts, header, footer, home, copies, info] =
    await Promise.all([
      commerce.listCollections({ drafts: true }),
      commerce.listProducts({ drafts: true }),
      getSettings('header'),
      getSettings('footer'),
      getPage('home'),
      Promise.all(
        PAGE_DOCUMENTS.map(
          async (name): Promise<CopyDocument> => ({
            file: `pages/${name}`,
            copy: await getPage(name),
          }),
        ),
      ),
      listInfoPages(),
    ]);
  const visible = collections.filter((collection) => !collection.draft);
  const hidden = collections.filter((collection) => collection.draft);
  const products = allProducts.filter((product) => !product.draft);
  const infoPages = info.filter((page) => !page.draft);
  const hiddenInfo = info
    .filter((page) => page.draft)
    .map((page) => ({ handle: page.id, title: plainHeading(page.title) }));
  // The sitemap lists only the categories the lists show. The links are checked against every page the
  // build writes, so a category with no product on sale (its page stays) is no broken link.
  const paths = pagePaths(
    listedCategories(visible, products),
    products,
    infoPages,
  );
  // The links of the menu, the help column, the page copy and the text of the information pages must name a page the build writes. This runs
  // once per build, here, and not in the header, the footer or the pages: a half-typed address would blank
  // the CMS preview. The search page is written too, though the sitemap leaves it out. The menu must also
  // fit one of the widths the header draws its links from; a menu that fits none stops the publish here too.
  const context = {
    withCombos: hasCombos(products),
    anchors: homeAnchorsOf(home),
  };
  const pages = [...pagePaths(visible, products, infoPages), routes.search()];
  const menu = navLinks(header, context);
  const unknown: UnknownLink[] = [
    ...unknownPageLinks(menu, pages).map(
      (link): UnknownLink => ({
        list: 'menu',
        link,
        hiddenTitle: hiddenCategoryTitle(link, hidden),
        hiddenPageTitle: hiddenInfoTitle(link, hiddenInfo),
      }),
    ),
    ...unknownPageLinks(footerHelpLinks(footer, context), pages).map(
      (link): UnknownLink => ({
        list: 'help',
        link,
        hiddenTitle: hiddenCategoryTitle(link, hidden),
        hiddenPageTitle: hiddenInfoTitle(link, hiddenInfo),
      }),
    ),
  ];
  const hiddenPages = {
    categories: hidden,
    products: allProducts.filter((product) => product.draft),
    info: hiddenInfo,
  };
  // The text of a hidden page is not on the site, so its links are checked once it is shown.
  const texts = infoPages.map((page) => ({
    file: `info/${page.id}`,
    address: routes.info(page.id),
    html: page.html,
  }));
  const copyProblems = [
    ...copyLinkProblems(copies, new Set(pages), hiddenPages),
    ...textLinkProblems(texts, new Set(pages), hiddenPages),
  ];
  const problems: string[] = [];
  if (unknown.length > 0) problems.push(unknownLinksError(unknown));
  if (linkWidthOf(menu.map((link) => link.label)) === undefined)
    problems.push(menuTooLongError());
  if (copyProblems.length > 0) problems.push(copyLinksError(copyProblems));
  // Every build refuses, the preview ones too: the CMS checks a publish with a preview build, so skipping
  // there would let a broken link be published. The page on screen is rendered on its own and stays.
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return new Response(sitemapXml(site, paths), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
