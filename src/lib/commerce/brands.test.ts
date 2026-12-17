import { describe, expect, it } from 'vitest';
import { distinctBrands } from './brands';

describe('distinctBrands', () => {
  it('returns no brands for an empty catalog', () => {
    expect(distinctBrands([])).toEqual([]);
  });

  it.each([
    ['undefined', [undefined]],
    ['the empty string', ['']],
    ['spaces only', ['   ']],
  ])('drops a product without a brand (%s)', (_label, brands) => {
    expect(distinctBrands(brands)).toEqual([]);
  });

  it('lists each brand once', () => {
    expect(
      distinctBrands(['Monverd', 'Sottcor', 'Monverd', undefined, 'Monverd']),
    ).toEqual(['Monverd', 'Sottcor']);
  });

  it('trims the names before comparing them', () => {
    expect(distinctBrands([' Monverd', 'Monverd ', 'Monverd'])).toEqual([
      'Monverd',
    ]);
  });

  it('treats names that differ only in case as one brand, keeping the first spelling', () => {
    expect(distinctBrands(['sottcor', 'Sottcor', 'SOTTCOR'])).toEqual([
      'sottcor',
    ]);
  });

  it('keeps names that differ in more than case', () => {
    expect(distinctBrands(['Monverd', 'Monver'])).toEqual([
      'Monver',
      'Monverd',
    ]);
  });

  it('sorts the brands in Spanish order, where ñ comes after n', () => {
    expect(distinctBrands(['Sottcor', 'Ñandú', 'Nutrex', 'Natura'])).toEqual([
      'Natura',
      'Nutrex',
      'Ñandú',
      'Sottcor',
    ]);
  });

  it('keeps the names as they are, with their punctuation', () => {
    expect(distinctBrands(["Green's & Natural", "Nature's Garden"])).toEqual([
      "Green's & Natural",
      "Nature's Garden",
    ]);
  });
});
