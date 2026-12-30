/**
 * The addresses of the site's pages, in one module. Paths end with a slash. A handle is
 * encoded as a single path segment, so a handle cannot point at another page.
 */

/** The path segment of the combos page: /tienda/combos/. */
export const COMBOS_SEGMENT = 'combos';

/**
 * The id of the map section on the contact page. The section, the footer's address link and the
 * contact card's address link all take it from here, so the link and its target cannot drift apart.
 */
export const CONTACT_MAP_ANCHOR = 'mapa';

/** The query parameter of the search page address that carries the search text: /buscar/?q=proteina. */
export const SEARCH_PARAM = 'q';

/** The query parameter of a product page address that names the variant it opens with: /producto/x/?sabor=id. */
export const VARIANT_PARAM = 'sabor';

const CONTACT_PATH = '/contacto/';
const SEARCH_PATH = '/buscar/';

const segment = (handle: string) => encodeURIComponent(handle);

/**
 * The category handles that would take the combos address. A category is a page at /tienda/<handle>/,
 * so a handle equal to the combos segment would build the same page twice. The comparison ignores
 * case, because some static hosts serve /Combos/ and /combos/ alike. Empty when no handle collides.
 */
export function comboSegmentCollisions(handles: readonly string[]): string[] {
  return handles.filter((handle) => handle.toLowerCase() === COMBOS_SEGMENT);
}

export const routes = {
  home: () => '/',
  shop: () => '/tienda/',
  category: (handle: string) => `/tienda/${segment(handle)}/`,
  combos: () => `/tienda/${COMBOS_SEGMENT}/`,
  /** A product's page. With a variant id, the page opens with that variant chosen. */
  product: (handle: string, variantId?: string) => {
    const path = `/producto/${segment(handle)}/`;
    return variantId === undefined || variantId === ''
      ? path
      : `${path}?${VARIANT_PARAM}=${encodeURIComponent(variantId)}`;
  },
  /**
   * The search results page. With a text, the text is encoded, so it cannot add parameters or end the
   * address; with none (or an empty one), the page alone.
   */
  search: (query?: string) =>
    query === undefined || query === ''
      ? SEARCH_PATH
      : `${SEARCH_PATH}?${SEARCH_PARAM}=${encodeURIComponent(query)}`,
  /** An information page, under its own prefix so it can never take the address of another page. */
  info: (id: string) => `/info/${segment(id)}/`,
  about: () => '/nosotros/',
  contact: () => CONTACT_PATH,
  /** The map section on the contact page. */
  contactMap: () => `${CONTACT_PATH}#${CONTACT_MAP_ANCHOR}`,
  /** The questions section on the home page. */
  faq: () => '/#preguntas',
  /** The JSON file of the product search. It is a file, so unlike the pages it has no trailing slash. */
  searchIndex: () => '/search-index.json',
  /** The JSON file of today's prices and stock, which the cart checks its lines against. */
  cartPrices: () => '/cart-prices.json',
};

/** The part of an address before its query and fragment: `/tienda/?q=1` is `/tienda/`, `/contacto#mapa` is `/contacto`. */
export function pathOfAddress(href: string): string {
  return href.split(/[?#]/, 1)[0] ?? '';
}

/**
 * Whether a path is a file rather than a page: its last part has a dot, as `/search-index.json` or an image
 * the build copies to `/_astro/`. A file is never given a final slash.
 */
export function isFilePath(path: string): boolean {
  return path.slice(path.lastIndexOf('/') + 1).includes('.');
}

/**
 * The address with the final slash that the build writes a page with: `/contacto` is `/contacto/`, and a query
 * or a fragment stays after it (`/tienda/proteinas?orden=precio` is `/tienda/proteinas/?orden=precio`). A file
 * (`isFilePath`) is kept as written, and so is anything that is not a path of the site, such as a full https://
 * address.
 */
export function withFinalSlash(href: string): string {
  const path = pathOfAddress(href);
  if (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.endsWith('/') ||
    isFilePath(path)
  ) {
    return href;
  }
  return `${path}/${href.slice(path.length)}`;
}

/** The address of the page an address names: its path with the final slash, without its query or fragment. */
export function pageOfAddress(href: string): string {
  return withFinalSlash(pathOfAddress(href));
}

/** Addresses below a nav link's own address that the link also covers: a product page is part of the shop. */
const SECTION_PREFIXES = new Map<string, readonly string[]>([
  [routes.shop(), ['/producto/']],
]);

/**
 * The nav link that the page at `path` is under, among the link addresses `hrefs`. A link covers its
 * own address, the pages below it and its section. With two matches the longer address wins, so the
 * combos page is under Combos, not Tienda. Undefined when no link covers the page.
 */
export function currentNavHref(
  path: string,
  hrefs: readonly string[],
): string | undefined {
  let current: string | undefined;
  for (const href of hrefs) {
    const prefixes = [href, ...(SECTION_PREFIXES.get(href) ?? [])];
    const covers = prefixes.some(
      (prefix) =>
        path === prefix || (prefix !== '/' && path.startsWith(prefix)),
    );
    if (covers && (current === undefined || href.length > current.length)) {
      current = href;
    }
  }
  return current;
}
