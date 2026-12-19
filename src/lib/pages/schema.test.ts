import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { pageSchemas, pagesSchema } from './schema';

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
  it('has a schema for each of the seven page files', () => {
    expect(Object.keys(pageSchemas(image)).sort()).toEqual([
      'about',
      'collection',
      'contacts',
      'home',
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
