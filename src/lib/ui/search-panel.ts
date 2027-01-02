/**
 * The panel under the header: a disclosure, not a dialog. The icon button opens it, focus moves to the
 * field, and nothing traps focus. `attachDisclosure` puts that button on a `dropdown` search box
 * (./search-box.ts) and `initSearchPanel` is the two together. `initSearchBoxes` starts every box on a
 * page, the panel and the inline ones. The product index starts loading on the first hover or focus of
 * the icon.
 */
import {
  closeOnLeave,
  initSearchBox,
  parseCopy,
  type SearchBox,
  type SearchPanelCopy,
} from './search-box';

/**
 * Makes a `dropdown` box the header's disclosure: the button toggles it and names the action
 * (`aria-expanded` and the open or close label), focus goes back to the button when Esc or the
 * button closes it, a press or focus outside the box and the button closes it, and the index starts
 * loading when the button is hovered or focused. Returns the function that undoes it.
 */
export function attachDisclosure(
  button: HTMLElement,
  box: SearchBox,
  copy: Pick<SearchPanelCopy, 'openLabel' | 'closeLabel'>,
): () => void {
  const stop = new AbortController();
  const { signal } = stop;
  const unsubscribe = box.subscribe(({ open, restoreFocus }) => {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? copy.closeLabel : copy.openLabel);
    if (!open && restoreFocus) button.focus();
  });
  button.addEventListener(
    'click',
    () => (box.isOpen() ? box.close(true) : box.open()),
    { signal },
  );
  button.addEventListener('pointerenter', box.preload, { signal });
  button.addEventListener('focus', box.preload, { signal });
  closeOnLeave([box.root, button], box, signal);
  return () => {
    stop.abort();
    unsubscribe();
  };
}

export interface SearchPanelOptions {
  /** The header's icon button. */
  readonly button: HTMLElement;
  /** The panel root, which holds the parts named by the data hooks. */
  readonly panel: HTMLElement;
  readonly copy: SearchPanelCopy;
  /** The prefix of the panel's ids; "search" by default, which gives "search-input" and so on. */
  readonly idPrefix?: string;
  /** The address of the index file; the site's own by default. */
  readonly indexUrl?: string;
  readonly fetchFn?: typeof fetch;
  /** Opens an address; the page's own navigation by default. */
  readonly navigate?: (url: string) => void;
  /** The fewest characters a search needs, for the hint; SEARCH_MIN_CHARS by default. */
  readonly minChars?: number;
}

export interface SearchPanel {
  open(): void;
  /** Closes the panel. `restoreFocus` sends focus back to the icon button. */
  close(restoreFocus: boolean): void;
  isOpen(): boolean;
  /** Opens or closes the panel without moving focus, for the CMS preview. */
  reveal(show: boolean): void;
  /** Removes every listener the panel added. */
  destroy(): void;
}

/** The panel started on each root, so the CMS preview can reach it (searchPanelOf). */
const panels = new WeakMap<HTMLElement, SearchPanel>();

/** The panel started on `root`, or undefined when none was. */
export function searchPanelOf(root: HTMLElement): SearchPanel | undefined {
  return panels.get(root);
}

/** Wires the panel markup and the header button: a dropdown box with the button as its disclosure. */
export function initSearchPanel(options: SearchPanelOptions): SearchPanel {
  const { button, panel, copy } = options;
  const box = initSearchBox({
    root: panel,
    idPrefix: options.idPrefix ?? 'search',
    copy,
    mode: 'dropdown',
    indexUrl: options.indexUrl,
    fetchFn: options.fetchFn,
    navigate: options.navigate,
    minChars: options.minChars,
  });
  const detach = attachDisclosure(button, box, copy);
  return {
    open: box.open,
    close: box.close,
    isOpen: box.isOpen,
    reveal: box.reveal,
    destroy: () => {
      detach();
      box.destroy();
    },
  };
}

/** The attribute a started box carries, so a second start on the same box does nothing. */
const READY_ATTRIBUTE = 'data-search-ready';

/**
 * Starts every search box in `scope`. A box is an element with `data-search-panel`, the copy in
 * `data-copy`, its mode in `data-mode` and its id prefix in `data-id-prefix`; a dropdown box is
 * toggled by the button whose `aria-controls` is the box's id. A box that is already started (it
 * has `data-search-ready`) is skipped, so two scripts on a page never wire one box twice; destroying
 * the box lets it start again.
 */
export function initSearchBoxes(scope: ParentNode = document): SearchPanel[] {
  const started: SearchPanel[] = [];
  for (const root of scope.querySelectorAll<HTMLElement>(
    '[data-search-panel]',
  )) {
    if (root.hasAttribute(READY_ATTRIBUTE)) continue;
    const copy = parseCopy(root.dataset.copy);
    if (copy === null) continue;
    const idPrefix = root.dataset.idPrefix ?? 'search';
    let box: SearchPanel;
    if (root.dataset.mode === 'inline') {
      box = initSearchBox({ root, idPrefix, copy, mode: 'inline' });
    } else {
      const button = Array.from(
        scope.querySelectorAll<HTMLElement>('[aria-controls]'),
      ).find(
        (candidate) => candidate.getAttribute('aria-controls') === root.id,
      );
      if (button === undefined) continue;
      box = initSearchPanel({ button, panel: root, copy, idPrefix });
    }
    root.setAttribute(READY_ATTRIBUTE, '');
    const panel: SearchPanel = {
      ...box,
      destroy: () => {
        box.destroy();
        root.removeAttribute(READY_ATTRIBUTE);
        panels.delete(root);
      },
    };
    panels.set(root, panel);
    started.push(panel);
  }
  return started;
}
