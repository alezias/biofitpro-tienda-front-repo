/**
 * Opens the home page question that an address names: /#faq-envios opens the question with that id
 * and scrolls to it. Some browsers open a closed <details> by themselves when the fragment is inside
 * it, others do not, so the page does it here: on the first load and whenever the fragment changes.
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
 * Opens the question that `hash` names and scrolls to it. Returns it, or undefined when the hash names
 * no question (no id, an unknown id, or an element that is not a <details>).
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
  target.scrollIntoView();
  return target;
}

/** Opens the question of the current address now, and again whenever the fragment changes. */
export function initFaqLinks(
  doc: Document = document,
  win: Pick<Window, 'location' | 'addEventListener'> = window,
): void {
  const open = (): void => {
    openQuestionAt(doc, win.location.hash);
  };
  open();
  win.addEventListener('hashchange', open);
}
