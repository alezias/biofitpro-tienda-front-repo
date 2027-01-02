/**
 * For the CMS preview only (preview-starts.ts). In Edit, the preview says on `document` which field
 * the person is editing (`cms:reveal`). This opens the panel that holds the field (the cart, the phone
 * menu or the search panel) and closes the other two. It moves no focus, since the person is typing in
 * the form, and it leaves the rest of the page usable, so they can pick another text. For a text of
 * the cart, the cart also draws a screen that holds it (cart-samples.ts).
 */
import { startCartSamples } from './cart-samples';
import { drawerOf } from './drawer';
import { searchPanelOf } from './search-panel';

/** A panel the preview can open: the document of its texts, its root, and how to show it. */
interface RevealPanel {
  readonly document: string;
  readonly element: Element;
  reveal(show: boolean): void;
}

/** What the preview says in `cms:reveal`. `element` and `document` are absent when the page has none. */
interface RevealDetail {
  readonly document?: string;
  readonly element?: Element | null;
  /** The field's path in its document, such as `sentTitle`; empty for a document itself. */
  readonly path?: string;
  readonly waitUntil?: (promise: Promise<unknown>) => void;
}

/**
 * The panel to open for a field. With an element, the panel that holds it; an element in plain sight
 * (outside every panel) opens nothing. With no element, the panel whose document is edited. No
 * document (no field is edited) opens nothing.
 */
export function panelToOpen<T extends RevealPanel>(
  field: RevealDetail,
  panels: readonly T[],
): T | undefined {
  if (field.document === undefined) return undefined;
  const { element } = field;
  if (element) return panels.find((panel) => panel.element.contains(element));
  return panels.find((panel) => panel.document === field.document);
}

const PANELS = [
  { document: 'settings/cart', id: 'cart-drawer', lookup: drawerOf },
  { document: 'settings/nav-drawer', id: 'nav-drawer', lookup: drawerOf },
  { document: 'settings/search', id: 'search-panel', lookup: searchPanelOf },
] as const;

/** The panels the page has, each with the controller the script started for it. */
function panelsOf(doc: Document): RevealPanel[] {
  return PANELS.flatMap(({ document: key, id, lookup }) => {
    const element = doc.getElementById(id);
    const controller = element && lookup(element);
    if (!element || !controller) return [];
    return [
      {
        document: key,
        element,
        reveal: (show: boolean) => controller.reveal(show),
      },
    ];
  });
}

/** The documents that have started their reveal, so a second start adds no listener. */
const wired = new WeakSet<Document>();

/** Starts the reveal of the CMS preview on `doc`. Safe to repeat. */
export function startPreviewReveal(doc: Document = document): void {
  if (wired.has(doc)) return;
  wired.add(doc);
  const showSample = startCartSamples(doc);

  doc.addEventListener('cms:reveal', (event) => {
    const detail = (event as CustomEvent<RevealDetail>).detail;
    const panels = panelsOf(doc);
    // Drawn first, so the wait below covers it too. A sample is in the cart, whatever else shows the text.
    const sampled = showSample(
      detail.document === 'settings/cart' ? detail.path : undefined,
    );
    const open = sampled
      ? panels.find((panel) => panel.document === 'settings/cart')
      : panelToOpen(detail, panels);
    for (const panel of panels) panel.reveal(panel === open);
    // The preview waits for this (1 s at most) before it scrolls to the field, so it ends when the panels have stopped sliding.
    detail.waitUntil?.(
      Promise.allSettled(
        panels.flatMap((panel) =>
          panel.element
            .getAnimations({ subtree: true })
            .map((animation) => animation.finished),
        ),
      ),
    );
  });

  // The preview's patch puts the closed state of the search panel back while this script still counts it
  // open, so the button's next click would close what is already closed. Put them in step; the reveal
  // that follows this event opens the panel again when it holds the field.
  doc.addEventListener('cms:updated', () => {
    const search = doc.getElementById('search-panel');
    const box = search ? searchPanelOf(search) : undefined;
    if (search?.hidden && box?.isOpen()) box.close(false);
  });
}
