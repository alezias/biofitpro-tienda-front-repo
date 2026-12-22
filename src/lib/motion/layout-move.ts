/**
 * Moves elements from the box they had to the box they have now, for a layout change that CSS cannot
 * animate (a button that goes to another row, a bar that grows). Motion's mini build has no layout
 * animation, so this does the measuring: it reads each element's box, runs the change that switches
 * the layout (a data attribute the stylesheet reads), reads the boxes again, and animates each element
 * from its old box to its new one with `animate` from motion/mini. The real `width` and `height` are
 * animated, with a `translate` for the position and never a `scale`, so an icon or a round end is
 * never stretched. An element inside another one that moves is moved relative to it, so the two moves
 * add up to the path the inner element would have taken alone.
 *
 * It is a module of its own and is imported only by the code that needs it, so it loads on the pages
 * that use it and costs the shared reveal module nothing. A move that is still running when a new one
 * starts is read where it is (its box on the screen, with what it has animated so far), stopped, and
 * the new move starts from there, so nothing snaps.
 */
import { animate } from 'motion/mini';
import type { Bezier } from './presets';

/** An element's box on the screen, in CSS pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Seconds and an easing curve. */
export interface MoveTiming {
  duration: number;
  ease: Bezier;
}

/** What one element animates: each value is a start and an end, and a value that does not change is left out. */
export type MoveFrames = Partial<
  Record<'width' | 'height' | 'transform', [string, string]>
>;

/** The part of an animation this module uses: when it has finished, and a way to stop it. */
interface Playback {
  finished: Promise<unknown>;
  cancel?: () => void;
}

export type MoveAnimateFn = (
  element: HTMLElement,
  keyframes: MoveFrames,
  options: MoveTiming,
) => Playback;

const PROPERTIES = ['width', 'height', 'transform'] as const;

/** The moves in progress, by element: the animations a new move or `stopMove` has to stop. */
const running = new WeakMap<HTMLElement, Playback>();

/** The box seen from `origin`: the same size, with the position measured from the origin's corner. */
export function within(box: Box, origin: Box): Box {
  return { ...box, x: box.x - origin.x, y: box.y - origin.y };
}

/** The keyframes that carry a box at `first` to the one at `last`; undefined when they are the same box. */
export function moveFrames(first: Box, last: Box): MoveFrames | undefined {
  const frames: MoveFrames = {};
  const dx = first.x - last.x;
  const dy = first.y - last.y;
  if (dx !== 0 || dy !== 0)
    frames.transform = [`translate(${dx}px, ${dy}px)`, 'translate(0px, 0px)'];
  if (first.width !== last.width)
    frames.width = [`${first.width}px`, `${last.width}px`];
  if (first.height !== last.height)
    frames.height = [`${first.height}px`, `${last.height}px`];
  return Object.keys(frames).length > 0 ? frames : undefined;
}

/** Stops the move an element is in and removes what it wrote inline, so the stylesheet's box applies again. */
export function stopMove(element: HTMLElement): void {
  running.get(element)?.cancel?.();
  running.delete(element);
  for (const property of PROPERTIES) element.style.removeProperty(property);
}

const boxOf = (element: HTMLElement): Box => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};

/**
 * Switches the layout with `change` and moves each element from where it was to where it is now. With no
 * `timing` the layout just switches (a visitor who asked for reduced motion). Resolves when every move has
 * ended; a move that a later move replaces never resolves.
 */
export function moveLayout(
  elements: readonly HTMLElement[],
  change: () => void,
  timing: MoveTiming | undefined,
  run: MoveAnimateFn = animate,
): Promise<void> {
  const first = elements.map(boxOf);
  for (const element of elements) stopMove(element);
  change();
  if (!timing) return Promise.resolve();
  const last = elements.map(boxOf);
  // The nearest element of the list that holds this one, whose own move carries it along.
  const holder = (element: HTMLElement): number => {
    for (let at = element.parentElement; at; at = at.parentElement) {
      const index = elements.indexOf(at);
      if (index >= 0) return index;
    }
    return -1;
  };
  const ended: Promise<unknown>[] = [];
  elements.forEach((element, index) => {
    const outer = holder(element);
    const frames = moveFrames(
      outer < 0
        ? (first[index] as Box)
        : within(first[index] as Box, first[outer] as Box),
      outer < 0
        ? (last[index] as Box)
        : within(last[index] as Box, last[outer] as Box),
    );
    if (!frames) return;
    try {
      const playback = run(element, frames, timing);
      running.set(element, playback);
      const end = (): void => {
        if (running.get(element) === playback) stopMove(element);
      };
      ended.push(playback.finished.then(end, end));
    } catch {
      stopMove(element);
    }
  });
  return Promise.all(ended).then(() => undefined);
}
