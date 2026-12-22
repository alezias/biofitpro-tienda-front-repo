import { describe, expect, it } from 'vitest';
import { createScrollSpeed } from './speed';

describe('createScrollSpeed', () => {
  it('is zero before any scroll event', () => {
    expect(createScrollSpeed().speed(1000)).toBe(0);
  });

  it('is zero after a single event: one position has no distance', () => {
    const tracker = createScrollSpeed();
    tracker.sample(500, 1000);
    expect(tracker.speed(1000)).toBe(0);
  });

  it('is the distance over the last 100 ms, in pixels per second', () => {
    const tracker = createScrollSpeed();
    tracker.sample(0, 1000);
    tracker.sample(60, 1050);
    tracker.sample(125, 1100);
    expect(tracker.speed(1100)).toBe(1250);
  });

  it('reads the same for a scroll up', () => {
    const tracker = createScrollSpeed();
    tracker.sample(1000, 0);
    tracker.sample(875, 100);
    expect(tracker.speed(100)).toBe(1250);
  });

  it('forgets what is older than 100 ms', () => {
    const tracker = createScrollSpeed();
    tracker.sample(0, 0);
    tracker.sample(500, 60);
    tracker.sample(510, 200);
    tracker.sample(520, 250);
    // The window before 250 ms holds only the last two events (200 and 250): 10 px in 50 ms.
    expect(tracker.speed(250)).toBe(200);
  });

  it('keeps a sample exactly 100 ms old', () => {
    const tracker = createScrollSpeed();
    tracker.sample(0, 0);
    tracker.sample(100, 100);
    expect(tracker.speed(100)).toBe(1000);
  });

  it('drops a sample 101 ms old', () => {
    const tracker = createScrollSpeed();
    tracker.sample(0, 0);
    tracker.sample(100, 101);
    expect(tracker.speed(101)).toBe(0);
  });

  it('is zero when the last event is older than the window', () => {
    const tracker = createScrollSpeed();
    tracker.sample(0, 0);
    tracker.sample(900, 80);
    expect(tracker.speed(300)).toBe(0);
  });

  it('divides by at least 50 ms, so a jump of one frame reads as a finite speed', () => {
    const tracker = createScrollSpeed();
    tracker.sample(0, 1000);
    tracker.sample(100, 1016);
    expect(tracker.speed(1016)).toBe(2000);
  });

  it('keeps few samples however long the page scrolls', () => {
    const tracker = createScrollSpeed();
    for (let i = 0; i < 1000; i++) tracker.sample(i * 10, i * 16);
    // 10 px per 16 ms over a 96 ms span of 7 samples: 60 px in 96 ms.
    expect(Math.round(tracker.speed(999 * 16))).toBe(625);
  });
});
