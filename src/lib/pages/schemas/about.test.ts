import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { ICON_PATHS } from '../../../components/icons/icon-paths';
import { undescribedFields } from '../shared';
import { aboutSchema, VALUE_ICONS } from './about';

const image = () => z.string();
const link = { label: 'Contacto', href: '/contacto/' };

const makeAbout = () => ({
  meta: {},
  story: {
    eyebrow: 'Nosotros',
    headline: 'Nutrición para entrenar mejor',
    paragraphs: ['Primer párrafo', 'Segundo párrafo'],
    buttons: [{ label: 'Ver productos', href: '/tienda/' }, link],
    image: { src: '/about.jpg', alt: 'Equipo' },
  },
  valuesEyebrow: 'Lo que nos importa',
  valuesTitle: 'Nuestros valores',
  values: VALUE_ICONS.map((icon) => ({
    icon,
    title: 'Valor',
    text: 'Texto del valor',
  })),
  brandsEyebrow: 'Marcas',
  brandsTitle: 'Trabajamos con marcas que conoces',
  brandsMoreLabel: 'Ver todas las marcas',
  closing: {
    title: '¿Listo para pedir?',
    shop: { label: 'Ver productos', href: '/tienda/' },
    whatsappLabel: 'Escríbenos por WhatsApp',
  },
});

const withStory = (story: Record<string, unknown>) => ({
  ...makeAbout(),
  story: { ...makeAbout().story, ...story },
});

describe('aboutSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(aboutSchema(image).parse(makeAbout())).toEqual(makeAbout());
  });

  it('accepts a file without the photo', () => {
    const file = makeAbout();
    const { image: _photo, ...story } = file.story;
    const parsed = aboutSchema(image).parse({ ...file, story });
    expect(parsed.story).toEqual(story);
    expect('image' in parsed.story).toBe(false);
  });

  it.each([
    'meta',
    'story',
    'valuesEyebrow',
    'valuesTitle',
    'values',
    'brandsEyebrow',
    'brandsTitle',
    'brandsMoreLabel',
    'closing',
  ])('requires the %s field', (key) => {
    const file: Record<string, unknown> = { ...makeAbout() };
    delete file[key];
    expect(aboutSchema(image).safeParse(file).success).toBe(false);
  });

  it.each([
    [0, false],
    [1, true],
    [3, true],
    [4, false],
  ])('with %i paragraphs: accepted is %s', (count, accepted) => {
    const paragraphs = Array.from({ length: count }, (_, i) => `Párrafo ${i}`);
    expect(
      aboutSchema(image).safeParse(withStory({ paragraphs })).success,
    ).toBe(accepted);
  });

  it.each([
    [0, false],
    [1, true],
    [2, true],
    [3, false],
  ])('with %i buttons: accepted is %s', (count, accepted) => {
    const buttons = Array.from({ length: count }, () => link);
    expect(aboutSchema(image).safeParse(withStory({ buttons })).success).toBe(
      accepted,
    );
  });

  it.each([
    [1, false],
    [2, true],
    [6, true],
    [7, false],
  ])('with %i values: accepted is %s', (count, accepted) => {
    const file = makeAbout();
    const values = Array.from({ length: count }, () => file.values[0]);
    expect(aboutSchema(image).safeParse({ ...file, values }).success).toBe(
      accepted,
    );
  });

  it.each(VALUE_ICONS)('has a drawing for the icon %s', (icon) => {
    expect(Object.hasOwn(ICON_PATHS, icon)).toBe(true);
  });

  it.each(VALUE_ICONS)('accepts the icon %s', (icon) => {
    const file = makeAbout();
    const values = file.values.map((value, i) =>
      i === 0 ? { ...value, icon } : value,
    );
    expect(aboutSchema(image).safeParse({ ...file, values }).success).toBe(
      true,
    );
  });

  it.each(['Shield', 'star', ''])('rejects the icon "%s"', (icon) => {
    const file = makeAbout();
    const values = file.values.map((value, i) =>
      i === 0 ? { ...value, icon } : value,
    );
    expect(aboutSchema(image).safeParse({ ...file, values }).success).toBe(
      false,
    );
  });

  it('defaults the photo alt text to empty', () => {
    const story = withStory({ image: { src: '/about.jpg' } }).story;
    expect(
      aboutSchema(image).parse({ ...makeAbout(), story }).story.image,
    ).toEqual({ src: '/about.jpg', alt: '' });
  });

  it('describes every field', () => {
    expect(undescribedFields(aboutSchema(image))).toEqual([]);
  });
});
