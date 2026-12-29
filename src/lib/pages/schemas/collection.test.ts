import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { collectionSchema } from './collection';

const makeCollection = () => ({
  homeLabel: 'Inicio',
  shopLabel: 'Tienda',
  breadcrumbLabel: 'Ruta de navegación',
  categoriesLabel: 'Categorías',
  allLabel: 'Todos',
  combosLabel: 'Combos',
  freeShippingBadge: 'Envío gratis desde {threshold}',
  sortLabel: 'Ordenar',
  sortOptions: [{ value: 'popular', label: 'Más pedidos' }],
  resultCount: {
    one: 'Mostrando {shown} de {total} producto',
    many: 'Mostrando {shown} de {total} productos',
  },
  loadMoreLabel: 'Ver más productos',
  emptyCollection: 'Sin productos',
});

describe('collectionSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(collectionSchema().parse(makeCollection())).toEqual(
      makeCollection(),
    );
  });

  it.each([
    'homeLabel',
    'shopLabel',
    'breadcrumbLabel',
    'categoriesLabel',
    'allLabel',
    'combosLabel',
    'freeShippingBadge',
    'sortLabel',
    'sortOptions',
    'resultCount',
    'loadMoreLabel',
    'emptyCollection',
  ])('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeCollection() };
    delete file[key];
    expect(collectionSchema().safeParse(file).success).toBe(false);
  });

  it.each(['one', 'many'])('requires resultCount.%s', (key) => {
    const resultCount: Record<string, string> = {
      ...makeCollection().resultCount,
    };
    delete resultCount[key];
    expect(
      collectionSchema().safeParse({ ...makeCollection(), resultCount })
        .success,
    ).toBe(false);
  });

  it('refuses a resultCount that is a single text', () => {
    expect(
      collectionSchema().safeParse({
        ...makeCollection(),
        resultCount: 'Mostrando {shown} de {total} productos',
      }).success,
    ).toBe(false);
  });

  it('no longer asks for the search copy', () => {
    const file = {
      ...makeCollection(),
      searchLabel: 'Buscar productos',
      queryCount: { one: 'x', many: 'y' },
    };
    expect(collectionSchema().parse(file)).toEqual(makeCollection());
  });

  it.each(['popular', 'price-asc', 'price-desc'])(
    'accepts the sort value %s',
    (value) => {
      const file = {
        ...makeCollection(),
        sortOptions: [{ value, label: 'Orden' }],
      };
      expect(collectionSchema().safeParse(file).success).toBe(true);
    },
  );

  it.each(['title', 'featured', 'Popular', ''])(
    'refuses the sort value %j',
    (value) => {
      const file = {
        ...makeCollection(),
        sortOptions: [{ value, label: 'Orden' }],
      };
      expect(collectionSchema().safeParse(file).success).toBe(false);
    },
  );

  it('requires a label on each sort option', () => {
    const file = { ...makeCollection(), sortOptions: [{ value: 'popular' }] };
    expect(collectionSchema().safeParse(file).success).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(collectionSchema())).toEqual([]);
  });
});

describe('src/content/pages/collection.yaml', () => {
  const file = fileURLToPath(
    new URL('../../../content/pages/collection.yaml', import.meta.url),
  );
  const raw = load(readFileSync(file, 'utf8')) as Record<string, unknown>;

  it('parses, with the count in its singular and plural forms', () => {
    const copy = collectionSchema().parse(
      Object.fromEntries(
        Object.entries(raw).filter(([key]) => key !== 'template'),
      ),
    );
    expect(copy.resultCount).toEqual({
      one: '{shown} de {total} producto',
      many: '{shown} de {total} productos',
    });
  });
});

describe('collectionSchema firstCombos', () => {
  it('takes a list of product links, and is optional', () => {
    const schema = collectionSchema(undefined, z.string());
    expect(
      schema.parse({ ...makeCollection(), firstCombos: ['a', 'b'] })
        .firstCombos,
    ).toEqual(['a', 'b']);
    expect(
      schema.parse({ ...makeCollection(), firstCombos: [] }).firstCombos,
    ).toEqual([]);
    expect(schema.parse(makeCollection()).firstCombos).toBeUndefined();
  });
});
