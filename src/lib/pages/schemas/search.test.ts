import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { TEXT_DEFAULTS } from '../../content-defaults';
import { pagesSchema } from '../schema';
import { undescribedFields } from '../shared';
import { searchSchema } from './search';

const makeSearch = () => ({
  meta: { title: 'Buscar — {store}' },
  homeLabel: 'Inicio',
  breadcrumbLabel: 'Ruta de navegación',
  pageLabel: 'Buscar',
  eyebrow: 'Búsqueda',
  title: 'Buscar productos',
  allLabel: 'Todos los productos',
  resultCount: {
    one: '{n} resultado para «{q}»',
    many: '{n} resultados para «{q}»',
  },
  shownLabel: 'mostrando {shown}',
  emptyText: 'Nada para «{q}». Mira {link}.',
  emptyLinkLabel: 'toda la tienda',
  minCharsHint: 'Escribe {min} letras',
  loadErrorText: 'No pudimos cargar',
  relevanceLabel: 'Relevancia',
});

describe('searchSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(searchSchema().parse(makeSearch())).toEqual(makeSearch());
  });

  it('gives breadcrumbLabel its default when the file leaves it out', () => {
    const file: Record<string, unknown> = { ...makeSearch() };
    delete file.breadcrumbLabel;
    expect(searchSchema().parse(file).breadcrumbLabel).toBe(
      TEXT_DEFAULTS.pages.search.breadcrumbLabel,
    );
  });

  it.each([
    'meta',
    'homeLabel',
    'pageLabel',
    'eyebrow',
    'title',
    'allLabel',
    'resultCount',
    'shownLabel',
    'emptyText',
    'emptyLinkLabel',
    'minCharsHint',
    'loadErrorText',
    'relevanceLabel',
  ])('requires %s', (key) => {
    const file: Record<string, unknown> = { ...makeSearch() };
    delete file[key];
    expect(searchSchema().safeParse(file).success).toBe(false);
  });

  it.each(['one', 'many'])('requires resultCount.%s', (key) => {
    const resultCount: Record<string, string> = {
      ...makeSearch().resultCount,
    };
    delete resultCount[key];
    expect(
      searchSchema().safeParse({ ...makeSearch(), resultCount }).success,
    ).toBe(false);
  });

  it('refuses a resultCount that is a single text', () => {
    expect(
      searchSchema().safeParse({ ...makeSearch(), resultCount: '{n}' }).success,
    ).toBe(false);
  });

  it('describes every field', () => {
    expect(undescribedFields(searchSchema())).toEqual([]);
  });

  it('is a page of the collection, picked by its template', () => {
    const image = () => z.string();
    expect(
      pagesSchema(image).parse({ ...makeSearch(), template: 'search' }),
    ).toMatchObject({ template: 'search', title: 'Buscar productos' });
  });
});

describe('src/content/pages/search.yaml', () => {
  const file = fileURLToPath(
    new URL('../../../content/pages/search.yaml', import.meta.url),
  );
  const raw = load(readFileSync(file, 'utf8')) as Record<string, unknown>;
  const copy = searchSchema().parse(
    Object.fromEntries(
      Object.entries(raw).filter(([key]) => key !== 'template'),
    ),
  );

  it('is the copy of the search page and parses', () => {
    expect(raw.template).toBe('search');
    expect(copy.title).toBe('Buscar productos');
  });

  it('keeps the placeholders the page script fills in', () => {
    expect(copy.resultCount.one).toBe('{n} resultado para «{q}»');
    expect(copy.resultCount.many).toBe('{n} resultados para «{q}»');
    expect(copy.shownLabel).toBe('mostrando {shown}');
    expect(copy.emptyText).toContain('«{q}»');
    expect(copy.emptyText.split('{link}')).toHaveLength(2);
    expect(copy.emptyLinkLabel).toBe('toda la tienda');
    expect(copy.minCharsHint).toContain('{min}');
    expect(copy.loadErrorText).toBe(
      'No pudimos cargar la búsqueda. Mostramos todos los productos.',
    );
  });

  it('names the page alone in the title, the site adds the store, and names the store by placeholder in the description', () => {
    expect(copy.meta.title).toBe('Buscar productos');
    expect(copy.meta.description).toContain('{store}');
  });
});
