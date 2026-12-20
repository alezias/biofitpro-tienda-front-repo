import { describe, expect, it } from 'vitest';
import { formatMoney, thresholdText, usd } from './money';

describe('formatMoney', () => {
  it.each([
    [5, 'USD', '$5.00'],
    [0, 'USD', '$0.00'],
    [19.9, 'USD', '$19.90'],
    [1234.5, 'USD', '$1,234.50'],
    [12.5, 'EUR', '€12.50'],
  ])('writes %s %s as %s', (amount, currency, text) => {
    expect(formatMoney(amount, currency)).toBe(text);
  });

  it('falls back to the amount and the code for a code the runtime does not know', () => {
    expect(formatMoney(5, 'not-a-code')).toBe('5.00 not-a-code');
    expect(formatMoney(1234.5, '')).toBe('1234.50 ');
  });
});

describe('usd', () => {
  it.each([
    [15, '$15.00'],
    [12.5, '$12.50'],
    [0, '$0.00'],
    [0.005, '$0.01'],
    [1234.5, '$1234.50'],
  ])('writes %s as %s', (amount, text) => {
    expect(usd(amount)).toBe(text);
  });
});

describe('thresholdText', () => {
  it.each([
    [30, '$30'],
    [0.5, '$0.50'],
    [30.5, '$30.50'],
    [30.506, '$30.51'],
    [0, '$0'],
    [29.999, '$30'],
  ])('writes %s as %s', (amount, text) => {
    expect(thresholdText(amount)).toBe(text);
  });
});
