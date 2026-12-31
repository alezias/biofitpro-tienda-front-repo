/**
 * The row of a product's photos. The row itself scrolls and snaps with CSS; this script follows it:
 * it marks the photo on screen (the slide, its dot and its small photo), which the zoom also reads,
 * and makes a small photo scroll to its own. Whether that scroll glides is the stylesheet's choice,
 * so reduced motion jumps.
 */

/** Which photo a row scrolled to `left` shows: the nearest one, never outside the list. */
export function photoAt(left: number, width: number, count: number): number {
  if (!(width > 0) || count < 1) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(left / width)));
}

/** The galleries already wired, so a second start adds no listener. */
const wired = new WeakSet<HTMLElement>();

/**
 * Wires one gallery: the row ([data-photo-row]) with its slides ([data-photo-slide]), the small
 * photos ([data-photo-choose]) and the dots ([data-photo-dot]). Without a row it does nothing. All
 * of them are looked up when used, so a patched page's added, removed or moved photo counts, and a
 * second call only marks the photo on screen again.
 */
export function initPhotoRow(root: HTMLElement): void {
  const find = (selector: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(selector),
  ];
  const findRow = (): HTMLElement | null =>
    root.querySelector<HTMLElement>('[data-photo-row]');

  const show = (): void => {
    const row = findRow();
    if (!row) return;
    const slides = find('[data-photo-slide]');
    const current = photoAt(row.scrollLeft, row.clientWidth, slides.length);
    for (const marked of [slides, find('[data-photo-dot]')]) {
      marked.forEach((element, index) => {
        element.toggleAttribute('data-current', index === current);
      });
    }
    find('[data-photo-choose]').forEach((thumb, index) => {
      thumb.setAttribute('aria-current', String(index === current));
    });
  };

  if (!wired.has(root)) {
    wired.add(root);
    root.addEventListener('click', (event) => {
      const thumb = (event.target as Element).closest<HTMLElement>(
        '[data-photo-choose]',
      );
      const row = findRow();
      if (!thumb || !row) return;
      const index = find('[data-photo-choose]').indexOf(thumb);
      row.scrollTo({ left: index * row.clientWidth });
    });
    // A scroll does not bubble: it is caught on its way down, so a row put in later is heard too.
    root.addEventListener('scroll', show, { capture: true, passive: true });
  }
  // A page shown again can come back with the row already scrolled, and a patched one with old marks.
  show();
}
