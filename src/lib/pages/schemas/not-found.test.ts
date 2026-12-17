import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { notFoundSchema } from './not-found';

const link = { label: 'Inicio', href: '/' };

const makeNotFound = () => ({
  meta: { title: 'No encontrado' },
  title: 'Nada aquí.',
  text: 'Esta página no existe.',
  ctaPrimary: link,
  ctaSecondary: { label: 'Tienda', href: '/tienda/' },
});

describe('notFoundSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(notFoundSchema().parse(makeNotFound())).toEqual(makeNotFound());
  });

  it.each(['meta', 'title', 'text', 'ctaPrimary', 'ctaSecondary'])(
    'requires %s',
    (key) => {
      const file: Record<string, unknown> = { ...makeNotFound() };
      delete file[key];
      expect(notFoundSchema().safeParse(file).success).toBe(false);
    },
  );

  it('describes every field', () => {
    expect(undescribedFields(notFoundSchema())).toEqual([]);
  });
});
