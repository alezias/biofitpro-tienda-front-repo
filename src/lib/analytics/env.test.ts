import { describe, expect, it } from 'vitest';
import { ANALYTICS_ON, analyticsSwitch } from './env';

describe('analyticsSwitch', () => {
  it('is on for ANALYTICS=on in the process environment', () => {
    expect(analyticsSwitch({ ANALYTICS: 'on' }, {})).toBe(true);
  });

  it('is on for ANALYTICS=on in a .env file', () => {
    expect(analyticsSwitch({}, { ANALYTICS: 'on' })).toBe(true);
  });

  it.each(['', 'off', 'ON', 'true', '1', 'on '])('is off for %j', (value) => {
    expect(analyticsSwitch({ ANALYTICS: value }, { ANALYTICS: value })).toBe(
      false,
    );
  });

  it('is off when neither environment sets it', () => {
    expect(analyticsSwitch({}, {})).toBe(false);
    expect(analyticsSwitch(undefined, undefined)).toBe(false);
  });

  it('reads the real environment by default, where the switch is not set', () => {
    const branch = process.env.WORKERS_CI_BRANCH;
    const expected =
      process.env.ANALYTICS === ANALYTICS_ON && (!branch || branch === 'main');
    expect(analyticsSwitch()).toBe(expected);
  });

  describe('branch guard', () => {
    it('follows ANALYTICS when there is no branch, as in a local build', () => {
      expect(analyticsSwitch({ ANALYTICS: 'on' }, {})).toBe(true);
      expect(analyticsSwitch({ ANALYTICS: 'off' }, {})).toBe(false);
    });

    it('follows ANALYTICS when there is an empty branch', () => {
      expect(
        analyticsSwitch({ ANALYTICS: 'on', WORKERS_CI_BRANCH: '' }, {}),
      ).toBe(true);
    });

    it('follows ANALYTICS on the production branch', () => {
      expect(
        analyticsSwitch({ ANALYTICS: 'on', WORKERS_CI_BRANCH: 'main' }, {}),
      ).toBe(true);
      expect(
        analyticsSwitch({ ANALYTICS: 'off', WORKERS_CI_BRANCH: 'main' }, {}),
      ).toBe(false);
      expect(
        analyticsSwitch({ WORKERS_CI_BRANCH: 'main' }, { ANALYTICS: 'on' }),
      ).toBe(true);
    });

    it.each([
      'feature/cart',
      't3/analytics-guards-and-tests',
      'Main',
      'main ',
      'master',
      'refs/heads/main',
    ])('is off on the branch %j even with ANALYTICS=on', (branch) => {
      expect(
        analyticsSwitch({ ANALYTICS: 'on', WORKERS_CI_BRANCH: branch }, {}),
      ).toBe(false);
      expect(
        analyticsSwitch({ WORKERS_CI_BRANCH: branch }, { ANALYTICS: 'on' }),
      ).toBe(false);
    });

    it('stays off on a non-production branch with ANALYTICS off', () => {
      expect(
        analyticsSwitch({ ANALYTICS: 'off', WORKERS_CI_BRANCH: 'feature' }, {}),
      ).toBe(false);
    });
  });
});
