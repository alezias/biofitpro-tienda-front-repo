/**
 * The keyboard and focus behaviour of the slide-in drawers (cart and navigation). Opening moves
 * focus into the panel, Tab stays inside it, Escape or a click on the backdrop closes it, and
 * focus goes back to the button that opened it. The open state is a class on the body, which the
 * stylesheet uses to show the panel. A closed panel is inert, so its links cannot be reached by
 * Tab or read by a screen reader. While the drawer is open the rest of the page is inert too, so
 * a screen reader cannot read past the panel and a tap cannot reach the page behind it.
 */

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * The elements in `root` that take keyboard focus, in document order. Disabled elements, elements
 * with tabindex -1, anything inside a hidden or inert part, and elements the stylesheet does not
 * display are left out. A display:none control cannot take focus, so it must not be the first one.
 */
export function focusableWithin(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      el.getAttribute('tabindex') !== '-1' &&
      !el.hasAttribute('disabled') &&
      !el.closest('[hidden], [inert]') &&
      (typeof el.checkVisibility === 'function' ? el.checkVisibility() : true),
  );
}

/**
 * Where Tab must wrap inside the panel: the index to focus, or null when the browser may move
 * focus on by itself. `current` is the index of the focused element, or -1 when focus is outside
 * the panel. Tab past the last element wraps to the first; Shift+Tab before the first wraps to the last.
 */
export function trapFocusTarget(
  count: number,
  current: number,
  backwards: boolean,
): number | null {
  if (count === 0) return null;
  if (backwards) return current <= 0 ? count - 1 : null;
  return current < 0 || current === count - 1 ? 0 : null;
}

interface DrawerOptions {
  /** The panel that slides in. It is made focusable when it has no tabindex. */
  panel: HTMLElement;
  /** The overlay behind the panel. A click on it closes the drawer. */
  backdrop?: HTMLElement | null;
  /** The button that opens the drawer. Focus returns to it on close. */
  trigger?: HTMLElement | null;
  /** The body class that marks the drawer as open. The stylesheet shows the panel with it. */
  openClass: string;
  /** The control that takes focus on open; the first focusable one in the panel when omitted. */
  initialFocus?: HTMLElement | null;
}

export interface Drawer {
  open(): void;
  close(): void;
  isOpen(): boolean;
}

/**
 * Wires one drawer to its panel, backdrop and trigger. Listeners on the document and on the
 * elements stay for the life of the page, so a drawer is created once per page.
 */
export function createDrawer(options: DrawerOptions): Drawer {
  const {
    panel,
    backdrop = null,
    trigger = null,
    openClass,
    initialFocus = null,
  } = options;
  let returnFocus: HTMLElement | null = null;
  // The parts of the page this drawer made inert, so closing gives back exactly those.
  const silenced: HTMLElement[] = [];

  const isOpen = (): boolean => document.body.classList.contains(openClass);

  /** Makes inert every part of the page that holds neither the panel nor its backdrop, and is not inert already. */
  function silenceRest(): void {
    for (const part of Array.from(document.body.children)) {
      if (!(part instanceof HTMLElement) || part.tagName === 'SCRIPT') continue;
      if (part.contains(panel) || (backdrop && part.contains(backdrop)))
        continue;
      if (part.hasAttribute('inert')) continue;
      part.setAttribute('inert', '');
      silenced.push(part);
    }
  }

  function restoreRest(): void {
    for (const part of silenced) part.removeAttribute('inert');
    silenced.length = 0;
  }

  function open(): void {
    if (isOpen()) return;
    returnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    document.body.classList.add(openClass);
    panel.removeAttribute('inert');
    silenceRest();
    trigger?.setAttribute('aria-expanded', 'true');
    const [first] = focusableWithin(panel);
    (initialFocus ?? first ?? panel).focus();
  }

  function close(): void {
    if (!isOpen()) return;
    document.body.classList.remove(openClass);
    panel.setAttribute('inert', '');
    restoreRest();
    trigger?.setAttribute('aria-expanded', 'false');
    (trigger ?? returnFocus)?.focus();
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusableWithin(panel);
    if (items.length === 0) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const current = items.indexOf(document.activeElement as HTMLElement);
    const wrapTo = trapFocusTarget(items.length, current, event.shiftKey);
    if (wrapTo === null) return;
    event.preventDefault();
    items[wrapTo]?.focus();
  }

  if (!panel.hasAttribute('tabindex')) panel.tabIndex = -1;
  panel.toggleAttribute('inert', !isOpen());
  trigger?.setAttribute('aria-expanded', String(isOpen()));
  trigger?.addEventListener('click', open);
  backdrop?.addEventListener('click', close);
  document.addEventListener('keydown', onKeydown);

  return { open, close, isOpen };
}
