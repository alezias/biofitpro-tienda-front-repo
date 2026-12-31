import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { TEXT_DEFAULTS } from '../../content-defaults';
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
  sortOptions: {
    popular: 'Más pedidos',
    priceAsc: 'Precio: menor a mayor',
    priceDesc: 'Precio: mayor a menor',
  },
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

  it.each(['breadcrumbLabel', 'categoriesLabel'] as const)(
    'gives %s its default when the file leaves it out',
    (key) => {
      const file: Record<string, unknown> = { ...makeCollection() };
      delete file[key];
      expect(collectionSchema().parse(file)[key]).toBe(
        TEXT_DEFAULTS.pages.collection[key],
      );
    },
  );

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

  it.each(['popular', 'priceAsc', 'priceDesc'] as const)(
    'needs the text of the sort option %s',
    (key) => {
      const { [key]: _, ...sortOptions } = makeCollection().sortOptions;
      expect(
        collectionSchema().safeParse({ ...makeCollection(), sortOptions })
          .success,
      ).toBe(false);
    },
  );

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
