import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { aboutSchema } from './about';

const image = () => z.string();
const link = { label: 'Contacto', href: '/contacto/' };

const makeAbout = () => ({
  meta: {},
  hero: {
    title: 'Nosotros',
    paragraphs: ['Primer párrafo'],
    image: { src: '/about.jpg', alt: 'Equipo' },
  },
  numbers: [{ num: '12k', label: 'Clientes' }],
  themeBlock: {
    eyebrow: 'Tema',
    title: 'Título',
    textHtml: 'Texto <a href="/">link</a>',
    cta: link,
    howTitle: 'Cómo',
    howItemsHtml: ['<b>Paso</b> uno'],
  },
  cta: { title: 'Escríbenos', text: 'Texto', button: link },
});

describe('aboutSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(aboutSchema(image).parse(makeAbout())).toEqual(makeAbout());
  });

  it.each(['meta', 'hero', 'numbers', 'themeBlock', 'cta'])(
    'requires the %s section',
    (key) => {
      const file: Record<string, unknown> = { ...makeAbout() };
      delete file[key];
      expect(aboutSchema(image).safeParse(file).success).toBe(false);
    },
  );

  it('defaults the hero image alt text to empty', () => {
    const file = makeAbout();
    const hero = { ...file.hero, image: { src: '/about.jpg' } };
    expect(aboutSchema(image).parse({ ...file, hero }).hero.image.alt).toBe('');
  });

  it('describes every field', () => {
    expect(undescribedFields(aboutSchema(image))).toEqual([]);
  });
});
