/**
 * Keeps the page still while a drawer or a dialog stops its scroll. Stopping the scroll takes the scrollbar
 * away, so on a desktop the page gets wider and its centred content jumps to the right. The stylesheet pads the
 * page by --scrollbar-width while the scroll is stopped. Call this before stopping it: the width cannot be read
 * once the scrollbar is gone. It is 0 where scrollbars float over the page, as on a phone.
 */
export function measureScrollbar(): void {
  // Something else already stopped the scroll: the width it measured still holds.
  if (getComputedStyle(document.body).overflowY === 'hidden') return;
  const root = document.documentElement;
  root.style.setProperty(
    '--scrollbar-width',
    `${window.innerWidth - root.clientWidth}px`,
  );
}
