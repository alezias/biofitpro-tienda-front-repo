/**
 * The zoom of the product photo. The page draws the photo, a round button and the labels; this
 * script keeps one open/closed state. On a phone the CSS grows the frame in place; from the md
 * width up it scales the photo inside the frame, around a point this script sets from the pointer,
 * so the area under the cursor is the one magnified. The scale and the growth live in the CSS.
 * The pure helpers (clamp, origin, view) are exported for tests; the page calls initPhotoZoom.
 */

/** A point in percent of the frame, or a pointer position in pixels. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The frame's box in pixels, as getBoundingClientRect gives it. */
export interface FrameRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The two accessible names of the zoom button. */
export interface ZoomLabels {
  readonly zoomIn: string;
  readonly zoomOut: string;
}

/** What the button and the frame show for one state. */
export interface ZoomView {
  readonly open: boolean;
  readonly pressed: 'true' | 'false';
  readonly label: string;
}

/** The middle of the frame: where a zoom started from the keyboard or the button is centred. */
export const CENTER_ORIGIN: Point = { x: 50, y: 50 };

/** Keeps a percentage between 0 and 100; anything that is not a finite number becomes the middle. */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, value));
}

/** One axis of the pointer inside the frame, in percent. A frame with no size gives the middle. */
function axisPercent(position: number, start: number, size: number): number {
  if (!(size > 0)) return 50;
  return clampPercent(((position - start) / size) * 100);
}

/** The point of the frame under the pointer, in percent, never outside 0 to 100. */
export function originFromPointer(pointer: Point, rect: FrameRect): Point {
  return {
    x: axisPercent(pointer.x, rect.left, rect.width),
    y: axisPercent(pointer.y, rect.top, rect.height),
  };
}

/** The value of the CSS transform-origin property for a point in percent. */
export function formatOrigin(origin: Point): string {
  return `${origin.x}% ${origin.y}%`;
}

/** What the button says and the frame shows for the open or closed state. */
export function zoomView(open: boolean, labels: ZoomLabels): ZoomView {
  return {
    open,
    pressed: open ? 'true' : 'false',
    label: open ? labels.zoomOut : labels.zoomIn,
  };
}

/**
 * The labels the page draws the zoom button with, or undefined when it draws none: the flag is
 * off, or the product has no photo (the drawing for no photo is not zoomed).
 */
export function resolveZoom(
  enabled: boolean,
  hasPhoto: boolean,
  labels: ZoomLabels,
): ZoomLabels | undefined {
  return enabled && hasPhoto ? labels : undefined;
}

/** The frames already wired, so a second start adds no listener. */
const wired = new WeakSet<HTMLElement>();

/**
 * Wires one photo frame (the element with data-photo-zoom). It needs the button
 * ([data-zoom-button], with data-label-in and data-label-out), the photo ([data-zoom-photo]) and
 * the layer that scales ([data-zoom-stage]); with any of them missing it does nothing. The button
 * and a click on a photo toggle the zoom, Escape closes it, and a click elsewhere does not. A frame
 * with several photos marks the one on screen with data-current, and the zoom works on that one. A
 * change of photo (that mark, or a photo's source) closes it. The button, the photo and its layer
 * are looked up when used, so a patched page's new ones work, and a second call adds nothing.
 * Returns a function that removes what the script put on the document.
 */
export function initPhotoZoom(
  root: HTMLElement,
  doc: Document = document,
): () => void {
  const find = <T extends HTMLElement>(selector: string): T | null =>
    root.querySelector<T>(selector);
  /** The button and its two names, or undefined when the frame draws none. */
  const control = ():
    | { button: HTMLElement; labels: ZoomLabels }
    | undefined => {
    const button = find('[data-zoom-button]');
    const zoomIn = button?.dataset.labelIn;
    const zoomOut = button?.dataset.labelOut;
    if (!button || !zoomIn || !zoomOut) return undefined;
    return { button, labels: { zoomIn, zoomOut } };
  };
  const onScreen = (): HTMLElement | null =>
    find('[data-current] [data-zoom-stage]') ?? find('[data-zoom-stage]');
  if (
    wired.has(root) ||
    !control() ||
    !find('[data-zoom-photo]') ||
    !onScreen()
  )
    return () => {};
  wired.add(root);

  // Read from the frame, so a patch that draws it closed again is followed.
  const isOpen = (): boolean => root.dataset.zoom === 'open';

  const render = (open: boolean): void => {
    const found = control();
    if (!found) return;
    const view = zoomView(open, found.labels);
    root.dataset.zoom = view.open ? 'open' : 'closed';
    found.button.setAttribute('aria-pressed', view.pressed);
    found.button.setAttribute('aria-label', view.label);
  };
  const setOrigin = (origin: Point): void => {
    const layer = onScreen();
    if (layer) layer.style.transformOrigin = formatOrigin(origin);
  };
  const toggle = (origin: Point): void => {
    const open = !isOpen();
    if (open) setOrigin(origin);
    render(open);
  };
  const close = (): void => {
    if (isOpen()) render(false);
  };

  root.addEventListener('click', (event) => {
    const target = event.target as Element;
    // A patch can turn this element into the box around another frame, which then answers for itself.
    const frame = target.closest('[data-photo-zoom]');
    if (frame && frame !== root) return;
    if (target.closest('[data-zoom-button]')) toggle(CENTER_ORIGIN);
    else if (target.closest('[data-zoom-photo]'))
      toggle(
        originFromPointer(
          { x: event.clientX, y: event.clientY },
          root.getBoundingClientRect(),
        ),
      );
  });
  root.addEventListener('pointermove', (event) => {
    if (!isOpen() || event.pointerType === 'touch') return;
    setOrigin(
      originFromPointer(
        { x: event.clientX, y: event.clientY },
        root.getBoundingClientRect(),
      ),
    );
  });
  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') close();
  };
  doc.addEventListener('keydown', onKeydown);

  const observer = new MutationObserver(close);
  observer.observe(root, {
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'srcset', 'data-current'],
  });

  return () => {
    doc.removeEventListener('keydown', onKeydown);
    observer.disconnect();
  };
}
