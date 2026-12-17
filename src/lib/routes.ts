/**
 * The addresses of the site's pages, in one module. Paths end with a slash. A handle is
 * encoded as a single path segment, so a handle cannot point at another page.
 */

/** The path segment of the combos page: /tienda/combos/. */
export const COMBOS_SEGMENT = 'combos';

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
  product: (handle: string) => `/producto/${segment(handle)}/`,
  about: () => '/nosotros/',
  contact: () => '/contacto/',
  /** The questions section on the home page. */
  faq: () => '/#preguntas',
};
