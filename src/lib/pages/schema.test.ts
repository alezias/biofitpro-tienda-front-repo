import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../content-text';
import { pageSchemas, pagesSchema } from './schema';
import { undescribedFields } from './shared';

/** Every help text of a JSON Schema, in document order. */
function helpTexts(node: unknown): string[] {
  if (typeof node !== 'object' || node === null) return [];
  return Object.entries(node).flatMap(([key, value]) =>
    key === 'description' && typeof value === 'string'
      ? [value]
      : helpTexts(value),
  );
}

const image = () => z.string();
const link = { label: 'Go', href: '/' };
const notFound = {
  template: 'not-found',
  meta: {},
  title: 'Nada.',
  text: 'No existe.',
  ctaPrimary: link,
  ctaSecondary: link,
};

describe('pagesSchema', () => {
  it('picks the branch by template', () => {
    expect(pagesSchema(image).parse(notFound)).toMatchObject({
      template: 'not-found',
      title: 'Nada.',
    });
  });

  it('rejects an unknown template and a file missing its fields', () => {
    expect(
      pagesSchema(image).safeParse({ ...notFound, template: 'x' }).success,
    ).toBe(false);
    expect(
      pagesSchema(image).safeParse({ template: 'not-found', meta: {} }).success,
    ).toBe(false);
  });

  it.each([
    ['es', /^Estos textos se usan en /],
    ['en', /^These texts are used on /],
  ] as const)(
    'says on the shared documents, in %s, where their texts are used',
    (language, line) => {
      const described = pagesSchema(image, language).options.flatMap((o) =>
        line.test(o.description ?? '') ? [o.shape.template.value] : [],
      );
      expect(described).toEqual(['collection', 'product', 'info']);
    },
  );

  it('no longer accepts the removed pages', () => {
    for (const template of [
      'faq',
      'account',
      'favorites',
      'privacy',
      'terms',
    ]) {
      expect(
        pagesSchema(image).safeParse({ ...notFound, template }).success,
      ).toBe(false);
    }
  });
});

describe('pageSchemas', () => {
  it('has a schema for each of the eight page files', () => {
    expect(Object.keys(pageSchemas(image)).sort()).toEqual([
      'about',
      'collection',
      'contacts',
      'home',
      'info',
      'not-found',
      'product',
      'search',
    ]);
  });

  it('has a schema for every page template of the union', () => {
    const names = Object.keys(pageSchemas(image));
    const union = pagesSchema(image).options.map(
      (o) => o.shape.template.value as string,
    );
    expect([...names].sort()).toEqual([...union].sort());
  });
});

describe('labels and help in two languages', () => {
  it.each([
    ['es', true],
    ['en', false],
  ] as const)(
    'gives every field of every page its %s help, and a label when one is required',
    (language, requireTitle) => {
      expect(
        undescribedFields(pagesSchema(image, language), requireTitle),
      ).toEqual([]);
    },
  );

  it('is Spanish when no language is given', () => {
    expect(z.toJSONSchema(pagesSchema(image))).toEqual(
      z.toJSONSchema(pagesSchema(image, 'es')),
    );
  });

  it('carries the Spanish label and help of the template field by default', () => {
    const json = JSON.stringify(z.toJSONSchema(pagesSchema(image)));
    expect(json).toContain('"title":"Tipo de página"');
    expect(json).toContain(
      'Página de la que este archivo es el texto. Se fija al crear el archivo; no lo cambies.',
    );
  });

  it('carries the English help of the template field, with no label, in en', () => {
    const json = JSON.stringify(z.toJSONSchema(pagesSchema(image, 'en')));
    expect(json).not.toContain('Tipo de página');
    expect(json).toContain(
      'Which page this file is the copy of. Set when the file is created; do not change it.',
    );
  });

  it.each(Object.keys(pageSchemas(image)))(
    'gives the %s page different help in each language, field by field',
    (name) => {
      const [es, en] = LANGUAGES.map((language) =>
        helpTexts(
          z.toJSONSchema(
            pageSchemas(image, language)[
              name as keyof ReturnType<typeof pageSchemas>
            ],
          ),
        ),
      );
      expect(es?.length).toBeGreaterThan(0);
      expect(es?.length).toBe(en?.length);
      es?.forEach((help, index) => {
        expect(help, `field ${index + 1} of ${name}`).not.toBe(en?.[index]);
      });
    },
  );
});
