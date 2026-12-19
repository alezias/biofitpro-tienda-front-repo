import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { collectionSchema } from './collection';

const makeCollection = () => ({
  metaSuffix: ' — BioFitPro',
  homeLabel: 'Inicio',
  shopLabel: 'Tienda',
  breadcrumbLabel: 'Ruta de navegación',
  categoriesLabel: 'Categorías',
  allLabel: 'Todos',
  combosLabel: 'Combos',
  freeShippingBadge: 'Envío gratis desde {threshold}',
  sortLabel: 'Ordenar',
  sortOptions: [{ value: 'popular', label: 'Más pedidos' }],
  resultCount: 'Mostrando {shown} de {total} productos',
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
    'metaSuffix',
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
