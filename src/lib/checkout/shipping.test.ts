import { describe, expect, it } from 'vitest';
import { thresholdText } from '../money';
import { freeShippingBadge, shippingStatus } from './shipping';

describe('freeShippingBadge', () => {
  it('fills the threshold into the copy', () => {
    expect(freeShippingBadge(30, 'Envío gratis desde {threshold}')).toBe(
      'Envío gratis desde $30',
    );
  });

  it('shows nothing when the store has no threshold', () => {
    expect(
      freeShippingBadge(0, 'Envío gratis desde {threshold}'),
    ).toBeUndefined();
  });

  it('shows nothing when the threshold is unset', () => {
    expect(
      freeShippingBadge(undefined, 'Envío gratis desde {threshold}'),
    ).toBeUndefined();
  });
});

describe('thresholdText', () => {
  it.each([
    [30, '$30'],
    [0.5, '$0.50'],
    [30.5, '$30.50'],
    [30.506, '$30.51'],
    [0, '$0'],
  ])('writes %s as %s', (amount, text) => {
    expect(thresholdText(amount)).toBe(text);
  });
});

describe('shippingStatus', () => {
  it.each([0, 40])(
    'is never free for %s when the store has no free shipping',
    (subtotal) => {
      expect(shippingStatus(subtotal, undefined)).toEqual({
        free: false,
        remaining: 0,
        progress: 0,
      });
    },
  );

  it.each([
    [29.99, 30, { free: false, remaining: 0.01, progress: 29.99 / 30 }],
    [30, 30, { free: true, remaining: 0, progress: 1 }],
    [30.01, 30, { free: true, remaining: 0, progress: 1 }],
    [29.999999999999996, 30, { free: true, remaining: 0, progress: 1 }],
    [0, 30, { free: false, remaining: 30, progress: 0 }],
    [15, 30, { free: false, remaining: 15, progress: 0.5 }],
    [-5, 30, { free: false, remaining: 35, progress: 0 }],
    [0, 0, { free: true, remaining: 0, progress: 1 }],
    [40, 0, { free: true, remaining: 0, progress: 1 }],
  ])('subtotal %s against threshold %s', (subtotal, threshold, expected) => {
    expect(shippingStatus(subtotal, threshold)).toEqual(expected);
  });
});
