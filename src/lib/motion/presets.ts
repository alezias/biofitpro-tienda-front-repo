/**
 * The motion presets as plain data: the easing tokens, the signature moves and the three page
 * intensities. Nothing here touches the DOM, so every number can be tested and copied to another
 * project with this folder. The same easing values live in the stylesheet's @theme block, which
 * the CSS-only hero uses; a test keeps the two in step.
 */

/** A cubic Bezier curve as the four control values Motion's WAAPI animations accept. */
export type Bezier = [number, number, number, number];

export const EASE_EXPO_OUT: Bezier = [0.16, 1, 0.3, 1];
export const EASE_QUART_OUT: Bezier = [0.25, 1, 0.5, 1];
export const EASE_POP: Bezier = [0.34, 1.56, 0.64, 1];

export type Intensity = 'rich' | 'calm' | 'quick';
/**
 * The moves a page can ask for with data-motion-move. `plain` is the single fade-and-rise that the
 * legacy data-reveal attribute maps to; it has no value of its own on a page.
 */
export type Move = 'rise' | 'follow' | 'cascade' | 'pop' | 'plain';

/** One animated value as a start and an end, in the order Motion's keyframes take. */
type Span<T> = [T, T];

/** What a move changes. The first value of each span is also the element's hidden starting state. */
export type Frames = {
  opacity?: Span<number>;
  transform: Span<string>;
  clipPath?: Span<string>;
};

interface Timing {
  /** Seconds. */
  duration: number;
  /** Seconds. */
  delay: number;
  ease: Bezier;
}

export interface Plan {
  frames: Frames;
  timing: Timing;
  /**
   * When set, the opacity runs on this timing and the rest of the frames on `timing`. A staggered
   * card fades in at once and only its rise waits for its turn, so a card is never left blank
   * while it waits.
   */
  fade?: Timing;
}

/** The trigger: an element reveals once its top is 8% inside the bottom of the screen. */
export const TRIGGER_MARGIN = '0px 0px -8% 0px';
/**
 * The trigger of a cascading card: it starts as it enters the screen, so a tall card is not left
 * blank while more of it scrolls into view. Headings and badges keep TRIGGER_MARGIN.
 */
export const CARD_MARGIN = '0px';
/** An element first seen with its top above this share of the screen height plays the catch-up version. */
export const CATCH_UP_LINE = 0.5;

/**
 * The margin of the pre-show observer: it sees a hidden element while it is still half a screen
 * below the bottom edge, so a fast scroll can show it before it enters.
 */
export const PRESHOW_MARGIN = '0px 0px 50% 0px';
/**
 * A batch that triggers, or a hidden element that comes within PRESHOW_MARGIN, while the page
 * scrolls faster than this (px/s): the batch plays the catch-up, and the element is shown at once.
 */
export const FAST_SCROLL_SPEED = 800;
/** The span of time the scroll speed is measured over, in milliseconds. */
export const FAST_SCROLL_WINDOW_MS = 100;

/** Below the md breakpoint (48rem): the rise has no clip, and few elements animate at once. */
export const PHONE_QUERY = '(max-width: 767.98px)';
export const PHONE_MAX_ANIMATING = 6;

/** The longest a head-script flag may hide content, in milliseconds. */
export const SAFETY_NET_MS = 3000;

/** The class on <html> that hides the marked elements until the reveal module takes over. */
export const MOTION_FLAG_CLASS = 'js-motion';

/** The fade of a cascading card: quick, so the card is more than half visible on the first frame after its animation starts. */
const FADE: Timing = { duration: 0.12, delay: 0, ease: EASE_QUART_OUT };
const CATCH_UP: Timing = { duration: 0.3, delay: 0, ease: EASE_QUART_OUT };

/** Moves each intensity runs; any other move on that page is left alone and shows at once. */
export const INTENSITY_MOVES: Record<Intensity, readonly Move[]> = {
  rich: ['rise', 'follow', 'cascade', 'pop'],
  calm: ['rise', 'follow', 'cascade'],
  quick: ['cascade'],
};

/** Only the rich intensity settles the photo inside a cascading card. */
const INTENSITY_PHOTO: Record<Intensity, boolean> = {
  rich: true,
  calm: false,
  quick: false,
};

interface Cascade {
  distance: number;
  duration: number;
  ease: Bezier;
  /** The most seconds between two cards of a batch. */
  stagger: number;
}

/** The most seconds the last card of a batch may wait: a batch never holds a card back longer. */
const BATCH_WINDOW = 0.1;

const CASCADE: Record<Intensity, Cascade> = {
  rich: {
    distance: 40,
    duration: 0.65,
    ease: EASE_EXPO_OUT,
    stagger: 0.07,
  },
  calm: {
    distance: 40,
    duration: 0.65,
    ease: EASE_EXPO_OUT,
    stagger: 0.07,
  },
  quick: {
    distance: 24,
    duration: 0.45,
    ease: EASE_QUART_OUT,
    stagger: 0.04,
  },
};

/** The legacy single fade-and-rise, by intensity, until each page asks for its own moves. */
const PLAIN: Record<
  Intensity,
  { distance: number; duration: number; ease: Bezier }
> = {
  rich: { distance: 24, duration: 0.6, ease: EASE_EXPO_OUT },
  calm: { distance: 12, duration: 0.45, ease: EASE_QUART_OUT },
  quick: { distance: 0, duration: 0.25, ease: EASE_QUART_OUT },
};

const PHOTO_SCALE = 1.08;
const PHOTO_DURATION = 0.9;

export function isIntensity(value: string | undefined): value is Intensity {
  return value !== undefined && Object.hasOwn(INTENSITY_MOVES, value);
}

/** Whether this intensity runs the move. A move it does not run leaves the element visible and still. */
export function runsMove(intensity: Intensity, move: string): move is Move {
  return (
    move === 'plain' ||
    (INTENSITY_MOVES[intensity] as readonly string[]).includes(move)
  );
}

/**
 * The seconds a card waits in a batch of `count` cards that trigger in the same frame: one stagger
 * per place in reading order, with the step cut so the last card never waits more than 100 ms.
 */
export function cascadeDelay(
  intensity: Intensity,
  index: number,
  count = 1,
): number {
  if (count < 2) return 0;
  const step = Math.min(CASCADE[intensity].stagger, BATCH_WINDOW / (count - 1));
  return index * step;
}

function translate(distance: number): string {
  return `translateY(${distance}px)`;
}

export interface PlanOptions {
  /** The element is already high on the screen when first seen: the shorter, plainer version. */
  catchUp?: boolean;
  /** Place of the card in its batch, counted from 0. Ignored by the other moves. */
  index?: number;
  /** How many cards are in the batch. Ignored by the other moves. */
  count?: number;
  /** A phone: the rise drops its clip, which is painted on the main thread. */
  phone?: boolean;
}

/**
 * The frames and timing of one move on a page of this intensity. A catch-up halves the distance,
 * takes 0.3 s on the quart curve and drops the stagger and the clip, so a visitor who scrolled fast
 * is never held up.
 */
export function planMove(
  move: Move,
  intensity: Intensity,
  { catchUp = false, index = 0, count = 1, phone = false }: PlanOptions = {},
): Plan {
  switch (move) {
    case 'rise':
      return {
        frames: {
          opacity: [0.001, 1],
          transform: [translate(catchUp ? 14 : 28), 'none'],
          ...(catchUp || phone
            ? {}
            : {
                clipPath: [
                  'inset(0 0 100% 0)',
                  'inset(0 0 0 0)',
                ] as Span<string>,
              }),
        },
        timing: catchUp
          ? CATCH_UP
          : { duration: 0.75, delay: 0, ease: EASE_EXPO_OUT },
      };
    case 'follow':
      return {
        frames: {
          opacity: [0, 1],
          transform: [translate(catchUp ? 8 : 16), 'none'],
        },
        timing: catchUp
          ? CATCH_UP
          : { duration: 0.6, delay: 0.09, ease: EASE_EXPO_OUT },
      };
    case 'cascade': {
      const { distance, duration, ease } = CASCADE[intensity];
      const delay = catchUp ? 0 : cascadeDelay(intensity, index, count);
      return {
        frames: {
          opacity: [0, 1],
          transform: [translate(catchUp ? distance / 2 : distance), 'none'],
        },
        timing: catchUp ? CATCH_UP : { duration, delay, ease },
        fade: FADE,
      };
    }
    case 'pop':
      return {
        frames: {
          opacity: [0, 1],
          transform: [catchUp ? 'scale(0.8)' : 'scale(0.6)', 'none'],
        },
        timing: catchUp
          ? CATCH_UP
          : { duration: 0.45, delay: 0.15, ease: EASE_POP },
      };
    case 'plain': {
      const { distance, duration, ease } = PLAIN[intensity];
      return {
        frames: {
          opacity: [0, 1],
          transform: [translate(catchUp ? distance / 2 : distance), 'none'],
        },
        timing: catchUp ? CATCH_UP : { duration, delay: 0, ease },
      };
    }
  }
}

/**
 * The photo inside a cascading card eases in from slightly larger, starting with its card. A
 * catch-up has no photo settle, and only the rich intensity has one at all.
 */
export function planPhoto(
  intensity: Intensity,
  { catchUp = false, index = 0, count = 1 }: PlanOptions = {},
): Plan | undefined {
  if (catchUp || !INTENSITY_PHOTO[intensity]) return undefined;
  return {
    frames: { transform: [`scale(${PHOTO_SCALE})`, 'none'] },
    timing: {
      duration: PHOTO_DURATION,
      delay: cascadeDelay(intensity, index, count),
      ease: EASE_EXPO_OUT,
    },
  };
}
