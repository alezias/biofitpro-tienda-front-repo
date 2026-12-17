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
  ])('requires the %s field', (key) => {
    const file: Record<string, unknown> = { ...makeAbout() };
    delete file[key];
    expect(aboutSchema(image).safeParse(file).success).toBe(false);
  });

  it.each([1, 3])('requires exactly two paragraphs, not %i', (count) => {
    const paragraphs = Array.from({ length: count }, (_, i) => `Párrafo ${i}`);
    expect(
      aboutSchema(image).safeParse(withStory({ paragraphs })).success,
    ).toBe(false);
  });

  it.each([1, 3])('requires exactly two buttons, not %i', (count) => {
    const buttons = Array.from({ length: count }, () => link);
    expect(aboutSchema(image).safeParse(withStory({ buttons })).success).toBe(
      false,
    );
  });

  it.each([3, 5])('requires exactly four values, not %i', (count) => {
    const file = makeAbout();
    const values = Array.from({ length: count }, () => file.values[0]);
    expect(aboutSchema(image).safeParse({ ...file, values }).success).toBe(
      false,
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
