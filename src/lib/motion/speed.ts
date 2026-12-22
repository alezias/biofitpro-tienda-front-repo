/**
 * How fast the page is scrolling, from the scroll positions a passive scroll listener reports.
 * It does nothing between scroll events and keeps only the samples of the last window, so it costs
 * a push and a trim per event and no work per frame. Plain data in, a number out, so a test can
 * feed it.
 */
import { FAST_SCROLL_WINDOW_MS } from './presets';

interface Sample {
  /** The scroll position, in pixels. */
  y: number;
  /** The time of the event, in milliseconds. */
  at: number;
}

/** The shortest span a speed is divided by, so a first jump of a frame or two still reads as a speed, not as infinite. */
const MIN_SPAN_MS = 50;

export interface ScrollSpeed {
  /** Records the scroll position at a time. */
  sample(y: number, at: number): void;
  /**
   * The distance scrolled over the last FAST_SCROLL_WINDOW_MS before `at`, in pixels per second.
   * Zero when no two scroll events came in that window.
   */
  speed(at: number): number;
}

export function createScrollSpeed(): ScrollSpeed {
  let samples: Sample[] = [];
  const recent = (at: number): Sample[] =>
    samples.filter((sample) => sample.at >= at - FAST_SCROLL_WINDOW_MS);
  return {
    sample(y, at) {
      samples = recent(at);
      samples.push({ y, at });
    },
    speed(at) {
      const inWindow = recent(at);
      const first = inWindow[0];
      const last = inWindow.at(-1);
      if (!first || !last) return 0;
      const span = Math.max(last.at - first.at, MIN_SPAN_MS);
      return (Math.abs(last.y - first.y) / span) * 1000;
    },
  };
}
