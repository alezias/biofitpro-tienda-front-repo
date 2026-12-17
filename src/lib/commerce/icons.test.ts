import { describe, expect, it } from 'vitest';
import { ICON_NAMES } from './icons';

describe('ICON_NAMES', () => {
  it('lists the eight category icons of the home page, then the default leaf', () => {
    expect(ICON_NAMES).toEqual([
      'dumbbell',
      'bolt',
      'flame',
      'curves',
      'capsule',
      'heart',
      'shield',
      'smile',
      'leaf',
    ]);
  });

  it('has no duplicate names', () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });
});
