/**
 * Links in page copy and in the text of the information pages. In a copy file of src/content/pages/, the value of
 * an `href` field is a link address: a path of the site (one slash, then no space: /contacto, /nosotros/) is
 * checked, with or without its final slash (`pageOfAddress`). Any other text of the copy is checked only for a
 * catalog address (/tienda/<category>/, /producto/<product>/, /info/<page>/), so a text such as "/mes" is not a
 * link. In the text of an information page, every link to a path of the site.
 * The sitemap endpoint checks them once per build, with the menu and footer links: an address that
 * names no page the build writes stops the publish, and so does a link to a hidden category, product or
 * information page (the message names it), or to the combos page of a catalog with no combo. The check is
 * not in the pages themselves, so a half-typed address does not blank the CMS preview.
 */
import type { Collection, Product } from '../commerce/types';
import { message } from '../content-messages';
import { LANGUAGES, type Language } from '../content-text';
import { isFilePath, pageOfAddress, pathOfAddress, routes } from '../routes';
import { linksInHtml, sitePathOf } from './text-links';

/** The hidden entries a link can name, with the title the message shows. */
export interface HiddenCatalog {
  readonly categories: readonly Pick<Collection, 'handle' | 'title'>[];
  readonly products: readonly Pick<Product, 'handle' | 'title'>[];
  /** The hidden information pages, by file name. */
  readonly info?: readonly Pick<Product, 'handle' | 'title'>[];
}

/** The rendered text of an information page: `file` names it in the message, `address` is its page. */
export interface TextDocument {
  readonly file: string;
  readonly address: string;
  readonly html: string;
}

/** A copy file and its content: `file` names it in the message (`pages/home`). */
export interface CopyDocument {
  readonly file: string;
  readonly copy: unknown;
}

/** A link in a copy file or a text that names no page the build writes, and why it is refused. */
export interface CopyLinkProblem {
  readonly file: string;
  /** The address as the file writes it. */
  readonly href: string;
  readonly reason:
    | 'hiddenCategory'
    | 'hiddenProduct'
    | 'hiddenInfo'
    | 'noCombos'
    | 'notPage';
  /** The name of the hidden category, product or information page, for those three reasons. */
  readonly title?: string;
}

/** A catalog address, with an optional trailing slash, query or fragment: kind and handle. */
const CATALOG_PATH = /^\/(tienda|producto|info)\/([^/?#]+)\/?(?:[?#].*)?$/;

/** An address under the shop or a product, where the message can say what is missing. */
const SHOP_PATH = /^\/(?:tienda|producto)\//;

/** A string of a copy file: its text, and whether it is a link address (it sits under an `href` key). */
interface CopyText {
  readonly text: string;
  readonly isLink: boolean;
}

/** Every string in a parsed copy file, at any depth, in document order, with whether it is a link address. */
function copyTextsIn(value: unknown, isLink = false): CopyText[] {
  if (typeof value === 'string') return [{ text: value, isLink }];
  if (Array.isArray(value)) {
    return value.flatMap((item) => copyTextsIn(item, isLink));
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) =>
      copyTextsIn(item, key === 'href'),
    );
  }
  return [];
}

function handleOf(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // A malformed escape names no handle; keeping it as it is reports it as missing.
    return segment;
  }
}

/**
 * The page a catalog address names, written the way the build writes it (`routes`), or undefined for
 * any other text. The combos address names the category page of `combos`, which is the combos page.
 */
export function catalogPageOf(text: string): string | undefined {
  const [, kind, segment = ''] = CATALOG_PATH.exec(text) ?? [];
  if (kind === undefined) return undefined;
  const handle = handleOf(segment);
  if (kind === 'info') return routes.info(handle);
  return kind === 'tienda' ? routes.category(handle) : routes.product(handle);
}

/** A whole text that is a path of the site: one slash, then no space or backslash, as the menu's addresses are. */
const SITE_PATH = /^\/(?!\/)[^\s\\]*$/;

/**
 * The page a whole text names, with its final slash: a catalog address, or any other path of the site that is
 * not a file. Undefined for other text, such as a sentence that holds a path, and for a file: the build copies
 * the images of the copy to `/_astro/`, and those are files, not pages.
 */
function pageOfText(text: string): string | undefined {
  const catalogPage = catalogPageOf(text);
  if (catalogPage !== undefined) return catalogPage;
  if (!SITE_PATH.test(text) || isFilePath(pathOfAddress(text)))
    return undefined;
  return pageOfAddress(text);
}

/**
 * The addresses in `copy` that name no page of `pages`, each once, in document order, with the page each names.
 * A value of an `href` field is checked as a link address (any path of the site); any other text only for a
 * catalog address. `pages` is the list of the pages the build writes.
 */
export function missingPageLinks(
  copy: unknown,
  pages: ReadonlySet<string>,
): { href: string; page: string }[] {
  const isLinkByText = new Map<string, boolean>();
  for (const { text, isLink } of copyTextsIn(copy)) {
    isLinkByText.set(text, (isLinkByText.get(text) ?? false) || isLink);
  }
  return [...isLinkByText].flatMap(([href, isLink]) => {
    const page = isLink ? pageOfText(href) : catalogPageOf(href);
    return page === undefined || pages.has(page) ? [] : [{ href, page }];
  });
}

/** Why a missing page is missing: it is a hidden entry, the combos page, or no page at all. */
function reasonOf(
  page: string,
  hidden: HiddenCatalog,
): Pick<CopyLinkProblem, 'reason' | 'title'> {
  const category = hidden.categories.find(
    (item) => routes.category(item.handle) === page,
  );
  if (category) return { reason: 'hiddenCategory', title: category.title };
  const product = hidden.products.find(
    (item) => routes.product(item.handle) === page,
  );
  if (product) return { reason: 'hiddenProduct', title: product.title };
  const info = hidden.info?.find((item) => routes.info(item.handle) === page);
  if (info) return { reason: 'hiddenInfo', title: info.title };
  return { reason: page === routes.combos() ? 'noCombos' : 'notPage' };
}

/**
 * The problems of the copy documents: every link address that names no page of `pages`, with its document and
 * the reason. `hidden` lists the hidden categories and products, so a link to one says so.
 */
export function copyLinkProblems(
  documents: readonly CopyDocument[],
  pages: ReadonlySet<string>,
  hidden: HiddenCatalog,
): CopyLinkProblem[] {
  return documents.flatMap(({ file, copy }) =>
    missingPageLinks(copy, pages).map(({ href, page }) => ({
      file,
      href,
      ...reasonOf(page, hidden),
    })),
  );
}

/**
 * The problems of the texts: every link to a path of the site that names no page of `pages`, with its
 * document and the reason. A link that leaves the site or stays on its own page is not checked.
 */
export function textLinkProblems(
  documents: readonly TextDocument[],
  pages: ReadonlySet<string>,
  hidden: HiddenCatalog,
): CopyLinkProblem[] {
  return documents.flatMap(({ file, address, html }) =>
    linksInHtml(html).flatMap((href) => {
      const path = sitePathOf(href, address);
      if (path === undefined) return [];
      const page = catalogPageOf(path) ?? pageOfAddress(path);
      return pages.has(page) ? [] : [{ file, href, ...reasonOf(page, hidden) }];
    }),
  );
}

function problemText(problem: CopyLinkProblem, language: Language): string {
  const values = {
    file: problem.file,
    link: problem.href,
    title: problem.title ?? '',
  };
  switch (problem.reason) {
    case 'hiddenCategory':
      return message('hiddenCategoryLink', language, values);
    case 'hiddenProduct':
      return message('hiddenProductLink', language, values);
    case 'hiddenInfo':
      return message('hiddenInfoLink', language, values);
    case 'noCombos':
      return message('comboLinkNoCombos', language, values);
    case 'notPage':
      return message(
        SHOP_PATH.test(problem.href) ? 'copyLinkNotPage' : 'textLinkNotPage',
        language,
        values,
      );
  }
}

/**
 * The publish's message for the problems: one line per problem in Spanish, then one per problem in
 * English, so the editor can find the document and the address.
 */
export function copyLinksError(problems: readonly CopyLinkProblem[]): string {
  return LANGUAGES.flatMap((language) =>
    problems.map((problem) => problemText(problem, language)),
  ).join('\n');
}
