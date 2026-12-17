import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { collectionSchema } from './collection';

const makeCollection = () => ({
  metaSuffix: ' — Tienda',
  allTag: 'Todos',
  sortLabel: 'Ordenar',
  sortOptions: [{ value: 'popular', label: 'Popular' }],
  emptyCollection: 'Sin productos',
  emptyFilter: 'Sin resultados',
});

describe('collectionSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(collectionSchema().parse(makeCollection())).toEqual(
      makeCollection(),
    );
  });

  it.each([
    'metaSuffix',
    'allTag',
    'sortLabel',
    'sortOptions',
    'emptyCollection',
    'emptyFilter',
  ])('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeCollection() };
    delete file[key];
    expect(collectionSchema().safeParse(file).success).toBe(false);
  });

  it('requires a label on each sort option', () => {
    const file = { ...makeCollection(), sortOptions: [{ value: 'popular' }] };
    expect(collectionSchema().safeParse(file).success).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(collectionSchema())).toEqual([]);
  });
});
