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

  it('treats names that differ only in case as one brand, keeping the spelling that sorts first', () => {
    expect(distinctBrands(['sottcor', 'Sottcor'])).toEqual(['Sottcor']);
    expect(distinctBrands(['sottcor', 'Sottcor', 'SOTTCOR'])).toEqual([
      'SOTTCOR',
    ]);
  });

  it('keeps the same spelling whatever the order of the products', () => {
    expect(distinctBrands(['sottcor', 'Sottcor'])).toEqual(
      distinctBrands(['Sottcor', 'sottcor']),
    );
    expect(distinctBrands(['sottcor', 'Sottcor', 'SOTTCOR'])).toEqual(
      distinctBrands(['SOTTCOR', 'Sottcor', 'sottcor']),
    );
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

  it('folds the case of non-ASCII letters: Ñandú and ñANDÚ are one brand', () => {
    expect(distinctBrands(['Ñandú', 'ñANDÚ'])).toEqual(['Ñandú']);
    expect(distinctBrands(['ñANDÚ', 'Ñandú'])).toEqual(['Ñandú']);
  });

  it('keeps Sottcór and Sottcor as two brands, because the accent differs', () => {
    expect(distinctBrands(['Sottcor', 'Sottcór'])).toEqual([
      'Sottcor',
      'Sottcór',
    ]);
  });

  it('counts an NFD spelling and its NFC spelling of é as one brand, in NFC', () => {
    expect(distinctBrands(['Café', 'Café'])).toEqual(['Café']);
    expect(distinctBrands(['Café', 'Café'])).toEqual(['Café']);
  });

  it('gives the same brands whatever the order of the products', () => {
    const products = [
      'Sottcor',
      'sottcor',
      'Monverd',
      'Ñandú',
      'ñANDÚ',
      'Café',
      'Café',
      ' Monverd ',
      undefined,
    ];
    const expected = ['Café', 'Monverd', 'Ñandú', 'Sottcor'];
    expect(distinctBrands(products)).toEqual(expected);
    expect(distinctBrands([...products].reverse())).toEqual(expected);
  });

  it('keeps the names as they are, with their punctuation', () => {
    expect(distinctBrands(["Green's & Natural", "Nature's Garden"])).toEqual([
      "Green's & Natural",
      "Nature's Garden",
    ]);
  });
});
