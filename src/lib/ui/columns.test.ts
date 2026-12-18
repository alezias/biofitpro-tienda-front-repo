import { describe, expect, it } from 'vitest';
import { columnClasses, rowColumns } from './columns';

describe('rowColumns', () => {
  it.each([
    [0, 4, 2],
    [1, 4, 2],
    [2, 4, 2],
    [3, 4, 3],
    [4, 4, 4],
    [5, 4, 3],
    [6, 4, 3],
    [7, 4, 4],
    [8, 4, 4],
    [9, 4, 3],
    [1, 3, 2],
    [3, 3, 3],
    [4, 3, 2],
    [5, 3, 3],
    [4, 2, 2],
  ])('%i cards, at most %i to a row: %i columns', (count, max, columns) => {
    expect(rowColumns(count, max)).toBe(columns);
  });
});

describe('columnClasses', () => {
  it.each([
    [1, 'md:grid-cols-2 lg:grid-cols-2'],
    [2, 'md:grid-cols-2 lg:grid-cols-2'],
    [3, 'md:grid-cols-3 lg:grid-cols-3'],
    [4, 'md:grid-cols-2 lg:grid-cols-4'],
  ])('%i goal cards (3 and 4 to a row): "%s"', (count, classes) => {
    expect(columnClasses(count, 3, 4)).toBe(classes);
  });

  it.each([
    [2, 'md:grid-cols-2 lg:grid-cols-2'],
    [3, 'md:grid-cols-2 lg:grid-cols-3'],
    [4, 'md:grid-cols-2 lg:grid-cols-4'],
    [5, 'md:grid-cols-2 lg:grid-cols-3'],
    [6, 'md:grid-cols-2 lg:grid-cols-3'],
  ])('%i value cards (2 and 4 to a row): "%s"', (count, classes) => {
    expect(columnClasses(count, 2, 4)).toBe(classes);
  });
});
