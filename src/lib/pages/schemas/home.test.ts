import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { homeSchema } from './home';

const image = () => z.string();
const link = { label: 'Tienda', href: '/tienda/' };

const makeHome = () => ({
  meta: {},
  hero: {
    title: 'Hola',
    text: 'Texto',
    ctaPrimary: link,
    ctaSecondary: link,
    note: 'Nota',
    image: { src: '/hero.jpg', alt: 'Hero' },
  },
  themeBar: { text: 'Tira', cta: link, cta2: link },
  collections: { title: 'Categorías' },
  products: { title: 'Productos', countLabel: 'productos' },
  values: [{ title: 'Valor', text: 'Texto' }],
  quote: { text: 'Cita', author: 'Autor' },
  colophon: {
    eyebrow: 'Eyebrow',
    title: 'Título',
    text: 'Texto',
    ctaPrimary: link,
    ctaSecondary: link,
    ctaThemes: link,
    stack: [{ strong: 'Fuerte', text: 'resto' }],
    env: { prefix: 'Pre', value: 'v', copyValue: 'c', copiedLabel: 'Copiado' },
  },
});

describe('homeSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(homeSchema(image).parse(makeHome())).toEqual(makeHome());
  });

  it.each([
    'meta',
    'hero',
    'themeBar',
    'collections',
    'products',
    'values',
    'quote',
    'colophon',
  ])('requires the %s section', (key) => {
    const file: Record<string, unknown> = { ...makeHome() };
    delete file[key];
    expect(homeSchema(image).safeParse(file).success).toBe(false);
  });

  it('defaults the hero image alt text to empty', () => {
    const file = makeHome();
    const hero = { ...file.hero, image: { src: '/hero.jpg' } };
    expect(homeSchema(image).parse({ ...file, hero }).hero.image.alt).toBe('');
  });

  it('describes every field', () => {
    expect(undescribedFields(homeSchema(image))).toEqual([]);
  });
});
