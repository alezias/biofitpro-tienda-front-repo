/**
 * Catalog links in page copy: an address of a category (/tienda/<category>/), the combos page
 * (/tienda/combos/) or a product (/producto/<product>/) typed in a copy file of src/content/pages/.
 * The sitemap endpoint checks them once per build, with the menu and footer links: an address that
 * names no page the build writes stops the publish, and so does a link to a hidden category or
 * product (the message names it), or to the combos page of a catalog with no combo. The check is not
 * in the pages themselves, so a half-typed address does not blank the CMS preview.
 */
import type { Collection, Product } from '../commerce/types';
import { message } from '../content-messages';
import { type Language, LANGUAGES } from '../content-text';
import { routes } from '../routes';

/** The hidden entries of the catalog a link can name, with the title the message shows. */
export interface HiddenCatalog {
  readonly categories: readonly Pick<Collection, 'handle' | 'title'>[];
  readonly products: readonly Pick<Product, 'handle' | 'title'>[];
}

/** A copy file and its content: `file` names it in the message (`pages/home`). */
export interface CopyDocument {
  readonly file: string;
  readonly copy: unknown;
}

/** A link in a copy file that names no page the build writes, and why it is refused. */
export interface CopyLinkProblem {
  readonly file: string;
  /** The address as the copy file writes it. */
  readonly href: string;
  readonly reason: 'hiddenCategory' | 'hiddenProduct' | 'noCombos' | 'notPage';
  /** The name of the hidden category or product, for those two reasons. */
  readonly title?: string;
}

/** A catalog address, with an optional trailing slash, query or fragment: kind and handle. */
const CATALOG_PATH = /^\/(tienda|producto)\/([^/?#]+)\/?(?:[?#].*)?$/;

/** Every string in a parsed copy file, at any depth, in document order. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(stringsIn);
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
  return kind === 'tienda' ? routes.category(handle) : routes.product(handle);
}

/**
 * The catalog addresses in `copy` that name no page of `pages`, each once, in document order, with the
 * page each names. `pages` is the list of the pages the build writes.
 */
export function missingCatalogLinks(
  copy: unknown,
  pages: ReadonlySet<string>,
): { href: string; page: string }[] {
  return [...new Set(stringsIn(copy))].flatMap((href) => {
    const page = catalogPageOf(href);
    return page === undefined || pages.has(page) ? [] : [{ href, page }];
  });
}

/** Why a missing page is missing: it is a hidden category or product, the combos page, or no page at all. */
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
  return { reason: page === routes.combos() ? 'noCombos' : 'notPage' };
}

/**
 * The problems of the copy documents: every catalog address that names no page of `pages`, with its
 * document and the reason. `hidden` lists the hidden categories and products, so a link to one says so.
 */
export function copyLinkProblems(
  documents: readonly CopyDocument[],
  pages: ReadonlySet<string>,
  hidden: HiddenCatalog,
): CopyLinkProblem[] {
  return documents.flatMap(({ file, copy }) =>
    missingCatalogLinks(copy, pages).map(({ href, page }) => ({
      file,
      href,
      ...reasonOf(page, hidden),
    })),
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
    case 'noCombos':
      return message('comboLinkNoCombos', language, values);
    case 'notPage':
      return message('copyLinkNotPage', language, values);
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
