import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../../pages/shared';
import type { Settings } from '../schema';
import { searchSchema } from './search';

const makeSearch = (): Settings<'search'> => ({
  kind: 'search',
  openLabel: 'Buscar productos',
  closeLabel: 'Cerrar búsqueda',
  inputLabel: 'Buscar productos',
  placeholder: 'Buscar producto o marca',
  escHint: 'Esc',
  ariaClear: 'Borrar búsqueda',
  resultsLabel: 'Resultados de la búsqueda',
  popularLabel: 'Populares',
  categoriesLabel: 'Categorías',
  popular: ['proteína', 'creatina'],
  emptyText: 'No encontramos resultados para «{q}». Prueba con otra palabra.',
  resultCount: { one: '{n} resultado', many: '{n} resultados' },
  viewAllBaseLabel: 'Ver todos los resultados',
  viewAllTopLabel: 'Ver todos',
  viewAllLabel: 'Ver todos los resultados ({n})',
  minCharsHint: 'Escribe al menos {min} letras',
});

describe('searchSchema', () => {
  const searchFile = fileURLToPath(
    new URL('../../../content/settings/search.yaml', import.meta.url),
  );

  it('parses a complete file without changing it', () => {
    expect(searchSchema().parse(makeSearch())).toEqual(makeSearch());
  });

  it('refuses a file that lacks any one of its keys, except the optional top link label', () => {
    const data = makeSearch();
    const accepted = Object.keys(data).filter((key) => {
      const file: Record<string, unknown> = { ...data };
      delete file[key];
      return searchSchema().safeParse(file).success;
    });
    // The texts with a default in src/lib/content-defaults.ts may be left out, as the optional top link label may.
    expect(accepted).toEqual([
      'openLabel',
      'closeLabel',
      'inputLabel',
      'escHint',
      'ariaClear',
      'resultsLabel',
      'viewAllBaseLabel',
      'viewAllTopLabel',
    ]);
  });

  it('accepts a file without the top link label, from a content cache made before it', () => {
    const { viewAllTopLabel: _omitted, ...older } = makeSearch();
    expect(searchSchema().parse(older).viewAllTopLabel).toBeUndefined();
  });

  it('refuses an empty top link label, which would leave the link without text', () => {
    expect(
      searchSchema().safeParse({ ...makeSearch(), viewAllTopLabel: '  ' })
        .success,
    ).toBe(false);
  });

  it('refuses an empty message for no results', () => {
    expect(
      searchSchema().safeParse({ ...makeSearch(), emptyText: '' }).success,
    ).toBe(false);
  });

  it('parses the real search.yaml file', () => {
    const result = searchSchema().safeParse(
      load(readFileSync(searchFile, 'utf8')),
    );
    expect(result.success).toBe(true);
    expect(result.success && result.data.kind).toBe('search');
  });

  it.each(Array.from({ length: 9 }, (_, count) => count))(
    'accepts a list of %i popular terms, up to the limit of 8',
    (count) => {
      const popular = Array.from({ length: count }, (_, i) => `término ${i}`);
      expect(
        searchSchema().safeParse({ ...makeSearch(), popular }).success,
      ).toBe(true);
    },
  );

  it('refuses 9 popular terms, one past the limit', () => {
    const popular = Array.from({ length: 9 }, (_, i) => `término ${i}`);
    expect(searchSchema().safeParse({ ...makeSearch(), popular }).success).toBe(
      false,
    );
  });

  it.each(['', '   '])(
    'refuses a popular term that is empty or blank (%j)',
    (term) => {
      expect(
        searchSchema().safeParse({
          ...makeSearch(),
          popular: ['proteína', term],
        }).success,
      ).toBe(false);
    },
  );

  it('describes every field', () => {
    expect(undescribedFields(searchSchema())).toEqual([]);
    expect(undescribedFields(searchSchema('en'), false)).toEqual([]);
  });

  it('labels a field in the language it is built for', () => {
    expect(searchSchema().shape.placeholder.meta()).toEqual({
      title: 'Texto del campo',
      description: 'Texto de ayuda dentro del campo de búsqueda vacío.',
    });
    expect(searchSchema('en').shape.placeholder.meta()).toEqual({
      description: 'Hint text inside the empty search field.',
    });
  });
});
