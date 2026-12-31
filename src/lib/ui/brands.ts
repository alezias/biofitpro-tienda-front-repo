/**
 * The button of the brands that a phone leaves out (AboutBrands.astro): it opens them all.
 */

/** The documents already wired, so a second start adds no listener. */
const wired = new WeakSet<Document>();

/**
 * Listens on the document for the button ([data-brands-more] button) of any brands section
 * ([data-brands]), one drawn later included.
 */
export function initBrands(doc: Document = document): void {
  if (wired.has(doc)) return;
  wired.add(doc);
  doc.addEventListener('click', (event) => {
    const button = (event.target as Element).closest(
      '[data-brands-more] button',
    );
    const section = button?.closest<HTMLElement>('[data-brands]');
    if (!section) return;
    const firstHidden = [...section.querySelectorAll<HTMLElement>('li')].find(
      (item) => item.offsetParent === null,
    );
    section.dataset.open = '';
    // The button goes away, so focus moves on to the first brand it showed.
    firstHidden?.querySelector('a')?.focus({ preventScroll: true });
  });
}
