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

/**
 * Wires one gallery: the row ([data-photo-row]) with its slides ([data-photo-slide]), the small
 * photos ([data-photo-choose]) and the dots ([data-photo-dot]). Without a row it does nothing.
 */
export function initPhotoRow(root: HTMLElement): void {
  const row = root.querySelector<HTMLElement>('[data-photo-row]');
  if (!row) return;
  const slides = row.querySelectorAll<HTMLElement>('[data-photo-slide]');
  const thumbs = root.querySelectorAll<HTMLElement>('[data-photo-choose]');
  const dots = root.querySelectorAll<HTMLElement>('[data-photo-dot]');

  const show = (): void => {
    const current = photoAt(row.scrollLeft, row.clientWidth, slides.length);
    for (const marked of [slides, dots]) {
      marked.forEach((element, index) => {
        element.toggleAttribute('data-current', index === current);
      });
    }
    thumbs.forEach((thumb, index) => {
      thumb.setAttribute('aria-current', String(index === current));
    });
  };

  thumbs.forEach((thumb, index) => {
    thumb.addEventListener('click', () => {
      row.scrollTo({ left: index * row.clientWidth });
    });
  });
  row.addEventListener('scroll', show, { passive: true });
  // A page shown again can come back with the row already scrolled.
  show();
}
