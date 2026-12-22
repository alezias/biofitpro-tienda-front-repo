import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  EASE_EXPO_OUT,
  FAST_SCROLL_SPEED,
  FAST_SCROLL_WINDOW_MS,
  PHONE_MAX_ANIMATING,
  PHONE_QUERY,
  PRESHOW_MARGIN,
  EASE_POP,
  EASE_QUART_OUT,
  INTENSITY_MOVES,
  type Intensity,
  type Move,
  cascadeDelay,
  isIntensity,
  planMove,
  planPhoto,
  runsMove,
} from './presets';

const INTENSITIES: Intensity[] = ['rich', 'calm', 'quick'];

describe('the easing tokens', () => {
  it('are the three curves of the design', () => {
    expect(EASE_EXPO_OUT).toEqual([0.16, 1, 0.3, 1]);
    expect(EASE_QUART_OUT).toEqual([0.25, 1, 0.5, 1]);
    expect(EASE_POP).toEqual([0.34, 1.56, 0.64, 1]);
  });

  it('match the tokens in the stylesheet, which the CSS-only hero uses', () => {
    const css = readFileSync(
      fileURLToPath(new URL('../../styles/global.css', import.meta.url)),
      'utf8',
    );
    const curve = (name: string): number[] => {
      const match = css.match(
        new RegExp(`--ease-${name}: cubic-bezier\\(([^)]*)\\);`),
      );
      if (!match?.[1]) throw new Error(`no --ease-${name} token`);
      return match[1].split(',').map(Number);
    };
    expect(curve('expo-out')).toEqual(EASE_EXPO_OUT);
    expect(curve('quart-out')).toEqual(EASE_QUART_OUT);
    expect(curve('pop')).toEqual(EASE_POP);
  });
});

describe('the fast-scroll and phone thresholds', () => {
  it('are the ones of the design', () => {
    expect(FAST_SCROLL_SPEED).toBe(800);
    expect(FAST_SCROLL_WINDOW_MS).toBe(100);
    expect(PRESHOW_MARGIN).toBe('0px 0px 50% 0px');
    expect(PHONE_QUERY).toBe('(max-width: 767.98px)');
    expect(PHONE_MAX_ANIMATING).toBe(6);
  });
});

describe('isIntensity', () => {
  it.each(['rich', 'calm', 'quick'])('accepts the intensity %s', (value) => {
    expect(isIntensity(value)).toBe(true);
  });

  it.each([
    undefined,
    '',
    'Rich',
    'rich ',
    'constructor',
    'toString',
    '__proto__',
  ])('rejects the intensity %j', (value) => {
    expect(isIntensity(value)).toBe(false);
  });
});

describe('runsMove', () => {
  it.each([
    ['rich', ['rise', 'follow', 'cascade', 'pop']],
    ['calm', ['rise', 'follow', 'cascade']],
    ['quick', ['cascade']],
  ] as const)('%s runs exactly %j and the plain rise', (intensity, moves) => {
    const all: Move[] = ['rise', 'follow', 'cascade', 'pop', 'plain'];
    expect(all.filter((move) => runsMove(intensity, move))).toEqual([
      ...moves,
      'plain',
    ]);
    expect(INTENSITY_MOVES[intensity]).toEqual(moves);
  });

  it.each(['', 'Rise', 'cascades', 'constructor', 'toString', '__proto__'])(
    'does not run the unknown move %j on any page',
    (value) => {
      for (const intensity of INTENSITIES)
        expect(runsMove(intensity, value)).toBe(false);
    },
  );
});

describe('cascadeDelay', () => {
  const ms = (intensity: Intensity, count: number): number[] =>
    Array.from({ length: count }, (_, i) =>
      Math.round(cascadeDelay(intensity, i, count) * 1000),
    );

  it('keeps 70 ms between two cards, and cuts the step so the last card never waits over 100 ms', () => {
    expect(ms('rich', 1)).toEqual([0]);
    expect(ms('rich', 2)).toEqual([0, 70]);
    expect(ms('rich', 3)).toEqual([0, 50, 100]);
    expect(ms('rich', 4)).toEqual([0, 33, 67, 100]);
    expect(ms('rich', 8)).toEqual([0, 14, 29, 43, 57, 71, 86, 100]);
    expect(ms('calm', 3)).toEqual([0, 50, 100]);
  });

  it('keeps 40 ms between cards on a quick page, up to the same 100 ms', () => {
    expect(ms('quick', 2)).toEqual([0, 40]);
    expect(ms('quick', 3)).toEqual([0, 40, 80]);
    expect(ms('quick', 4)).toEqual([0, 33, 67, 100]);
  });

  it('is zero without a batch size, or with a batch of one', () => {
    expect(cascadeDelay('rich', 0)).toBe(0);
    expect(cascadeDelay('rich', 3)).toBe(0);
    expect(cascadeDelay('rich', 3, 1)).toBe(0);
  });
});

describe('planMove', () => {
  it('unmasks a heading: a 28 px rise with the clip opening from the top, 0.75 s expo-out', () => {
    expect(planMove('rise', 'rich')).toEqual({
      frames: {
        opacity: [0.001, 1],
        transform: ['translateY(28px)', 'none'],
        clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'],
      },
      timing: { duration: 0.75, delay: 0, ease: EASE_EXPO_OUT },
    });
  });

  it('lets the line under a heading follow 90 ms later with a 16 px rise', () => {
    expect(planMove('follow', 'rich')).toEqual({
      frames: { opacity: [0, 1], transform: ['translateY(16px)', 'none'] },
      timing: { duration: 0.6, delay: 0.09, ease: EASE_EXPO_OUT },
    });
  });

  it('brings a card in with a 40 px rise over 0.65 s, delayed by its place in the group', () => {
    expect(planMove('cascade', 'rich', { index: 0 })).toEqual({
      frames: { opacity: [0, 1], transform: ['translateY(40px)', 'none'] },
      timing: { duration: 0.65, delay: 0, ease: EASE_EXPO_OUT },
      fade: { duration: 0.12, delay: 0, ease: EASE_QUART_OUT },
    });
    expect(
      planMove('cascade', 'rich', { index: 1, count: 2 }).timing.delay,
    ).toBeCloseTo(0.07, 10);
    expect(
      planMove('cascade', 'rich', { index: 2, count: 3 }).timing.delay,
    ).toBeCloseTo(0.1, 10);
    expect(planMove('cascade', 'calm', { index: 1, count: 3 }).timing).toEqual({
      duration: 0.65,
      delay: 0.05,
      ease: EASE_EXPO_OUT,
    });
  });

  it('gives the quick cascade 24 px over 0.45 s quart-out', () => {
    expect(planMove('cascade', 'quick', { index: 1, count: 2 })).toEqual({
      frames: { opacity: [0, 1], transform: ['translateY(24px)', 'none'] },
      timing: { duration: 0.45, delay: 0.04, ease: EASE_QUART_OUT },
      fade: { duration: 0.12, delay: 0, ease: EASE_QUART_OUT },
    });
  });

  it('fades a cascading card in 0.12 s on the quart curve, with no delay, whatever its place and in a catch-up too', () => {
    for (const intensity of INTENSITIES)
      for (const index of [0, 1, 2]) {
        const plan = planMove('cascade', intensity, { index, count: 3 });
        expect(plan.fade).toEqual({
          duration: 0.12,
          delay: 0,
          ease: EASE_QUART_OUT,
        });
      }
    expect(planMove('cascade', 'rich', { catchUp: true }).fade).toEqual({
      duration: 0.12,
      delay: 0,
      ease: EASE_QUART_OUT,
    });
  });

  it('gives the other moves no separate fade', () => {
    for (const move of ['rise', 'follow', 'pop', 'plain'] as const)
      expect(planMove(move, 'rich').fade).toBeUndefined();
  });

  it('lands a badge from 60% with the overshoot curve, 150 ms after its heading', () => {
    expect(planMove('pop', 'rich')).toEqual({
      frames: { opacity: [0, 1], transform: ['scale(0.6)', 'none'] },
      timing: { duration: 0.45, delay: 0.15, ease: EASE_POP },
    });
  });

  it.each([
    ['rich', 24, 0.6, EASE_EXPO_OUT],
    ['calm', 12, 0.45, EASE_QUART_OUT],
    ['quick', 0, 0.25, EASE_QUART_OUT],
  ] as const)(
    'maps the legacy fade on a %s page to %i px over %d s',
    (intensity, distance, duration, ease) => {
      expect(planMove('plain', intensity)).toEqual({
        frames: {
          opacity: [0, 1],
          transform: [`translateY(${distance}px)`, 'none'],
        },
        timing: { duration, delay: 0, ease },
      });
    },
  );

  describe('on a phone', () => {
    it('drops the clip of the unmask rise and keeps its distance and timing', () => {
      expect(planMove('rise', 'rich', { phone: true })).toEqual({
        frames: {
          opacity: [0.001, 1],
          transform: ['translateY(28px)', 'none'],
        },
        timing: { duration: 0.75, delay: 0, ease: EASE_EXPO_OUT },
      });
    });

    it('leaves every other move as it is', () => {
      for (const move of ['follow', 'cascade', 'pop', 'plain'] as const)
        expect(
          planMove(move, 'rich', { phone: true, index: 1, count: 2 }),
        ).toEqual(planMove(move, 'rich', { index: 1, count: 2 }));
    });
  });

  describe('as a catch-up', () => {
    const CATCH_UP = { duration: 0.3, delay: 0, ease: EASE_QUART_OUT };

    it('takes 0.3 s on the quart curve with no delay, for every move and intensity', () => {
      const moves: Move[] = ['rise', 'follow', 'cascade', 'pop', 'plain'];
      for (const intensity of INTENSITIES)
        for (const move of moves)
          expect(
            planMove(move, intensity, { catchUp: true, index: 4 }).timing,
          ).toEqual(CATCH_UP);
    });

    it('halves the distance and drops the clip of a heading', () => {
      expect(planMove('rise', 'rich', { catchUp: true }).frames).toEqual({
        opacity: [0.001, 1],
        transform: ['translateY(14px)', 'none'],
      });
    });

    it('halves the other distances and the pop scale', () => {
      expect(
        planMove('follow', 'rich', { catchUp: true }).frames.transform,
      ).toEqual(['translateY(8px)', 'none']);
      expect(
        planMove('cascade', 'rich', { catchUp: true }).frames.transform,
      ).toEqual(['translateY(20px)', 'none']);
      expect(
        planMove('cascade', 'quick', { catchUp: true }).frames.transform,
      ).toEqual(['translateY(12px)', 'none']);
      expect(
        planMove('pop', 'rich', { catchUp: true }).frames.transform,
      ).toEqual(['scale(0.8)', 'none']);
      expect(
        planMove('plain', 'rich', { catchUp: true }).frames.transform,
      ).toEqual(['translateY(12px)', 'none']);
    });
  });
});

describe('planPhoto', () => {
  it('eases the photo in from 108% over 0.9 s, starting with its card', () => {
    expect(planPhoto('rich', { index: 0 })).toEqual({
      frames: { transform: ['scale(1.08)', 'none'] },
      timing: { duration: 0.9, delay: 0, ease: EASE_EXPO_OUT },
    });
    expect(planPhoto('rich', { index: 2, count: 3 })?.timing.delay).toBeCloseTo(
      0.1,
      10,
    );
  });

  it('is left out of a catch-up and of every intensity but rich', () => {
    expect(planPhoto('rich', { catchUp: true })).toBeUndefined();
    expect(planPhoto('calm')).toBeUndefined();
    expect(planPhoto('quick')).toBeUndefined();
  });
});
