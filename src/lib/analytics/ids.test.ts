import { describe, expect, it } from 'vitest';
import {
  GA4_ID_PATTERN,
  META_PIXEL_ID_PATTERN,
  TIKTOK_PIXEL_ID_PATTERN,
} from './ids';

describe.each([
  [
    'GA4',
    GA4_ID_PATTERN,
    ['G-ABC123XYZ9', 'G-ABCDEF'],
    [
      'G-ABC12',
      'G-abc123xyz9',
      'X-ABC123XYZ9',
      'G-ABC123XYZ9 ',
      'G-ABC123XYZ9\n',
      'xG-ABC123XYZ9',
      'G-ABC123XYZ9"',
    ],
  ],
  [
    'Meta',
    META_PIXEL_ID_PATTERN,
    ['123456789012345', '1234567890'],
    [
      '123456789',
      '123456789012345678901',
      '12345678901234a',
      ' 123456789012345',
      '123456789012345\n',
    ],
  ],
  [
    'TikTok',
    TIKTOK_PIXEL_ID_PATTERN,
    ['ABCDEFGHIJ1234567890', 'ABCDEFGHIJ'],
    [
      'ABCDEFGHI',
      'abcdefghij1234567890',
      'ABCDEFGHIJ-234567890',
      'ABCDEFGHIJ1234567890\n',
    ],
  ],
])('%s ID pattern', (_name, pattern, good, bad) => {
  it.each(good)('accepts %j', (id) => {
    expect(pattern.test(id)).toBe(true);
  });
  it.each(bad)('refuses %j', (id) => {
    expect(pattern.test(id)).toBe(false);
  });
});
