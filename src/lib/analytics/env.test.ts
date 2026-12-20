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
    expect(analyticsSwitch()).toBe(process.env.ANALYTICS === ANALYTICS_ON);
  });
});
