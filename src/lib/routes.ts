/**
 * The addresses of the site's pages, in one module. Paths end with a slash. A handle is
 * encoded as a single path segment, so a handle cannot point at another page.
 */

/** The path segment of the combos page: /tienda/combos/. */
export const COMBOS_SEGMENT = 'combos';

const segment = (handle: string) => encodeURIComponent(handle);

export const routes = {
  home: () => '/',
  shop: () => '/tienda/',
  category: (handle: string) => `/tienda/${segment(handle)}/`,
  combos: () => `/tienda/${COMBOS_SEGMENT}/`,
  product: (handle: string) => `/producto/${segment(handle)}/`,
  about: () => '/nosotros/',
  contact: () => '/contacto/',
  /** The questions section on the home page. */
  faq: () => '/#preguntas',
};
