import { describe, expect, it } from 'vitest';
import { shippingStatus } from './shipping';

describe('shippingStatus', () => {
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
