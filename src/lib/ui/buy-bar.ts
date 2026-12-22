/**
 * The compact buy bar of the product page, on a phone. While the bar is stuck to the bottom of the screen
 * it is one short row with a round WhatsApp button. When the page scrolls to the bar's own place under the
 * buy box, the round button grows into the full "Pedir por WhatsApp" button on its own row, and scrolling
 * back up reverses it. The stylesheet draws both layouts from `data-bar-state` on the bar ("stuck" or
 * "settled"); this script decides which one applies and moves the parts between them.
 *
 * The state comes from two 1 px markers under the bar, watched with one IntersectionObserver: the bar settles
 * when either comes on screen and goes compact when either leaves it. The first sits where the stuck row lands,
 * the second a little under the bottom of the labeled bar. So going down the page the bar grows as the row
 * lands, and going back up it starts to shrink while the whole labeled bar is still on screen. The labeled
 * bar also sticks to the bottom of the screen, so a fast flick or a late report cannot carry its buttons under
 * the edge before the move. The markers do not move when the layout switches (the bar and the strip under it
 * always add up to the same height), so the observer never feeds back into itself. The state is never taken
 * from the bar's own stuck state, which changes as the bar grows.
 * The first report sets the state at once; later ones are animated, except for a visitor who asked for
 * reduced motion and on a screen that is not a phone, where the layout just switches.
 */
import { animate } from 'motion/mini';
import { moveLayout, type MoveTiming } from '../motion/layout-move';
import {
  EASE_EXPO_OUT,
  EASE_QUART_OUT,
  PHONE_QUERY,
  type Bezier,
} from '../motion/presets';

export type BarState = 'stuck' | 'settled';

/** The bar growing into the labeled layout: slow and soft, with the label coming in a little later. */
export const EXPAND: MoveTiming = { duration: 0.55, ease: EASE_EXPO_OUT };
/** The bar going back to the compact row: a little faster, after the label has faded out. */
export const COLLAPSE: MoveTiming = { duration: 0.35, ease: EASE_QUART_OUT };

export interface FadeTiming {
  duration: number;
  delay?: number;
  ease: Bezier;
}

/** The label comes in about 150 ms after the bar starts to grow. */
export const LABEL_IN: FadeTiming = {
  duration: 0.3,
  delay: 0.15,
  ease: EASE_QUART_OUT,
};
/** The label fades out before the bar starts to move back. */
export const LABEL_OUT: FadeTiming = {
  duration: 0.12,
  delay: 0,
  ease: EASE_QUART_OUT,
};

/** A label this faint is already gone: the bar does not wait for it to fade out. */
const GONE_BELOW = 0.02;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * The media feature the stylesheet gates the compact layouts on. A browser without it keeps the labeled bar its
 * classes give it, so the script must not fade or move that bar either.
 */
const SCRIPTING_QUERY = '(scripting: enabled)';

interface Playback {
  finished: Promise<unknown>;
  cancel?: () => void;
}

/** What the bar reads from the page and how it animates; a test replaces each of them. */
export interface BuyBarEnv {
  /** Animates the opacity of an element. */
  fade: (
    element: HTMLElement,
    keyframes: { opacity: [number, number] },
    timing: FadeTiming,
  ) => Playback;
  /** Switches the layout and moves the parts to their new boxes. */
  move: typeof moveLayout;
  /**
   * Calls `report` once when the markers start to be watched, with whether any is on the screen, then when one
   * changes, with whether it came onto the screen. Returns a function that stops watching.
   */
  watch: (
    markers: readonly Element[],
    report: (near: boolean) => void,
  ) => () => void;
  /** Whether the browser applies the compact layouts (the stylesheet gates them on scripting being enabled). */
  scripting: () => boolean;
  /** Whether the screen is a phone (below md). */
  phone: () => boolean;
  /** Whether the visitor asked for reduced motion. */
  reducedMotion: () => boolean;
}

function matches(query: string): boolean {
  return (
    typeof window.matchMedia === 'function' && window.matchMedia(query).matches
  );
}

/** The real watcher: one IntersectionObserver on the markers. Without one the bar stays the compact row. */
function watchMarkers(
  markers: readonly Element[],
  report: (near: boolean) => void,
): () => void {
  if (typeof IntersectionObserver !== 'function') return () => undefined;
  const observer = new IntersectionObserver((entries) => {
    // The first report has every marker; a later one has only those that changed, all the same way.
    if (entries.length > 0)
      report(entries.some((entry) => entry.isIntersecting));
  });
  for (const marker of markers) observer.observe(marker);
  return () => observer.disconnect();
}

const REAL: BuyBarEnv = {
  fade: (element, keyframes, timing) => animate(element, keyframes, timing),
  move: moveLayout,
  watch: watchMarkers,
  scripting: () => matches(SCRIPTING_QUERY),
  phone: () => matches(PHONE_QUERY),
  reducedMotion: () => matches(REDUCED_MOTION_QUERY),
};

/** The state a marker report asks for: the bar settles when a marker is on the screen. */
export function stateFor(markerOnScreen: boolean): BarState {
  return markerOnScreen ? 'settled' : 'stuck';
}

function opacityOf(element: HTMLElement): number {
  const value = Number.parseFloat(getComputedStyle(element).opacity);
  return Number.isNaN(value) ? 1 : value;
}

/**
 * Wires the compact bar of one order box (the element with data-product-order). Does nothing when the box
 * has no compact bar, or when the browser does not draw the compact layouts. Returns a function that stops watching and ends what is moving.
 */
export function initBuyBar(
  root: HTMLElement,
  overrides: Partial<BuyBarEnv> = {},
): () => void {
  const bar = root.querySelector<HTMLElement>('[data-product-bar="compact"]');
  const markers = [...root.querySelectorAll<HTMLElement>('[data-bar-marker]')];
  const backdrop = bar?.querySelector<HTMLElement>('[data-bar-backdrop]');
  const label = bar?.querySelector<HTMLElement>('[data-bar-label]');
  if (!bar || markers.length === 0 || !backdrop || !label)
    return () => undefined;
  const env: BuyBarEnv = { ...REAL, ...overrides };
  if (!env.scripting()) return () => undefined;
  const parts = [
    backdrop,
    ...bar.querySelectorAll<HTMLElement>(
      '[data-quantity], [data-add-to-cart], [data-order-whatsapp], [data-bar-icon]',
    ),
  ];

  const layoutState = (): BarState =>
    bar.dataset.barState === 'settled' ? 'settled' : 'stuck';

  /** The state the visitor's scroll position asks for. The layout follows it, after a fade when it goes back. */
  let wanted: BarState = layoutState();
  /** Counts the requests, so a step that waited for the label can tell that a newer request replaced it. */
  let turn = 0;
  let seen = false;
  const fades = new Map<HTMLElement, Playback>();

  const stopFade = (element: HTMLElement): void => {
    fades.get(element)?.cancel?.();
    fades.delete(element);
    element.style.removeProperty('opacity');
  };

  /** Fades from `from` to `to`; the inline opacity goes when the fade ends, so the stylesheet's applies again. */
  const fade = (
    element: HTMLElement,
    from: number,
    to: number,
    timing: FadeTiming,
  ): Playback | undefined => {
    stopFade(element);
    try {
      const playback = env.fade(element, { opacity: [from, to] }, timing);
      fades.set(element, playback);
      const end = (): void => {
        if (fades.get(element) === playback) stopFade(element);
      };
      playback.finished.then(end, end);
      return playback;
    } catch {
      stopFade(element);
      return undefined;
    }
  };

  /** Switches at once, ending anything that is moving. */
  const jump = (state: BarState): void => {
    void env.move(
      parts,
      () => bar.setAttribute('data-bar-state', state),
      undefined,
    );
    stopFade(label);
    stopFade(backdrop);
  };

  const expand = (): void => {
    // A collapse still fading the label out has moved nothing yet: bring the label back where it is.
    if (layoutState() === 'settled') {
      fade(label, opacityOf(label), 1, { ...LABEL_IN, delay: 0 });
      return;
    }
    const backdropFrom = opacityOf(backdrop);
    void env.move(
      parts,
      () => bar.setAttribute('data-bar-state', 'settled'),
      EXPAND,
    );
    fade(backdrop, backdropFrom, 0, EXPAND);
    fade(label, 0, 1, LABEL_IN);
  };

  const collapse = (mine: number): void => {
    const move = (): void => {
      if (mine !== turn) return;
      const backdropFrom = opacityOf(backdrop);
      void env.move(
        parts,
        () => {
          stopFade(label);
          bar.setAttribute('data-bar-state', 'stuck');
        },
        COLLAPSE,
      );
      fade(backdrop, backdropFrom, 1, COLLAPSE);
    };
    const labelFrom = opacityOf(label);
    const fading =
      labelFrom > GONE_BELOW ? fade(label, labelFrom, 0, LABEL_OUT) : undefined;
    if (fading) fading.finished.then(move, () => undefined);
    else move();
  };

  const request = (next: BarState): void => {
    if (next === wanted) return;
    wanted = next;
    turn += 1;
    if (!seen || !env.phone() || env.reducedMotion()) jump(next);
    else if (next === 'settled') expand();
    else collapse(turn);
  };

  const stop = env.watch(markers, (onScreen) => {
    // The first report sets the state with no move: `seen` is still false while it is handled.
    request(stateFor(onScreen));
    seen = true;
  });

  return () => {
    stop();
    turn += 1;
    for (const element of [...fades.keys()]) stopFade(element);
    void env.move(parts, () => undefined, undefined);
  };
}
