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
  searchLabel: 'Buscar productos',
  searchPlaceholder: 'Buscar por producto, marca o categoría',
  resultCount: 'Mostrando {shown} de {total} productos',
  queryCount: {
    one: '{n} resultado para «{q}»',
    many: '{n} resultados para «{q}»',
  },
  emptySearch: 'No encontramos productos para «{q}».',
  clearSearchLabel: 'Borrar búsqueda',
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
    'searchLabel',
    'searchPlaceholder',
    'resultCount',
    'queryCount',
    'emptySearch',
    'clearSearchLabel',
    'loadMoreLabel',
    'emptyCollection',
  ])('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeCollection() };
    delete file[key];
    expect(collectionSchema().safeParse(file).success).toBe(false);
  });

  it.each(['one', 'many'])('requires the queryCount form %s', (form) => {
    const counts: Record<string, string> = { ...makeCollection().queryCount };
    delete counts[form];
    const file = { ...makeCollection(), queryCount: counts };
    expect(collectionSchema().safeParse(file).success).toBe(false);
  });

  it('keeps the search copy as it is written', () => {
    const parsed = collectionSchema().parse(makeCollection());
    expect(parsed.queryCount).toEqual({
      one: '{n} resultado para «{q}»',
      many: '{n} resultados para «{q}»',
    });
    expect(parsed.emptySearch).toBe('No encontramos productos para «{q}».');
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
