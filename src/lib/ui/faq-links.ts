/**
 * Opens the home page question that an address names: /#faq-envios opens the question with that id
 * and scrolls to it. Some browsers open a closed <details> by themselves when the fragment is inside
 * it, others do not, so the page does it here: on the first load, whenever the fragment changes, and
 * when a link to the question is clicked again (the address does not change then, so no hashchange).
 */

/** The id a fragment names, decoded; empty for no fragment or one that is not valid percent-encoding. */
function fragmentId(hash: string): string {
  try {
    return decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return '';
  }
}

/**
 * Opens the question that `hash` names and scrolls to it. Returns the question, or undefined when the
 * hash names no question (no id, an unknown id, or an element that is not a <details>).
 */
export function openQuestionAt(
  doc: Document,
  hash: string,
): HTMLDetailsElement | undefined {
  const id = fragmentId(hash);
  if (id === '') return undefined;
  const target = doc.getElementById(id);
  if (!(target instanceof HTMLDetailsElement)) return undefined;
  target.open = true;
  // A block that has not grown in is drawn smaller, which would put the scroll a little off.
  target.closest('[data-grow]')?.setAttribute('data-grow-state', 'done');
  target.scrollIntoView();
  return target;
}

/** The windows already wired, so a second start adds no listener and scrolls nowhere. */
const wired = new WeakSet<object>();

/**
 * Opens the question of the current address now, and again whenever the fragment changes or a link
 * to a question on this page is clicked. A modified click (a new tab) or one with another button
 * leaves this page where it is.
 */
export function initFaqLinks(
  doc: Document = document,
  win: Pick<Window, 'location' | 'addEventListener'> = window,
): void {
  if (wired.has(win)) return;
  wired.add(win);
  const open = (): void => {
    openQuestionAt(doc, win.location.hash);
  };
  open();
  win.addEventListener('hashchange', open);
  doc.addEventListener('click', (event) => {
    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link =
      event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    const url = new URL(link.getAttribute('href') ?? '', win.location.href);
    if (url.pathname !== win.location.pathname || url.hash === '') return;
    openQuestionAt(doc, url.hash);
  });
}
