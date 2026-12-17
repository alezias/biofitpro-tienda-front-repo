// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { favorites, isFavorite, toggleFavorite } from './favorites';

describe('favorites', () => {
  beforeEach(() => favorites.set([]));

  it('toggles a handle on and off', () => {
    toggleFavorite('whey');
    expect(isFavorite('whey')).toBe(true);
    toggleFavorite('whey');
    expect(isFavorite('whey')).toBe(false);
  });

  it('keeps the other handles', () => {
    toggleFavorite('a');
    toggleFavorite('b');
    toggleFavorite('a');
    expect(favorites.get()).toEqual(['b']);
  });
});
