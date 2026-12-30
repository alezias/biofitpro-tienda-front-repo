import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { ICON_PATHS } from '../../../components/icons/icon-paths';
import type { Language } from '../../content-text';
import { undescribedFields } from '../shared';
import { aboutSchema, VALUE_ICONS } from './about';

const image = () => z.string();
const link = { label: 'Contacto', href: '/contacto/' };

/** One section of each of the page's own types, built fresh by each call so a test can change it. */
const sectionsOfAbout = () => ({
  story: {
    type: 'story',
    eyebrow: 'Nosotros',
    headline: 'Nutrición para entrenar mejor',
    paragraphs: ['Primer párrafo', 'Segundo párrafo'],
    buttons: [{ label: 'Ver productos', href: '/tienda/' }, link],
    image: { src: '/about.jpg', alt: 'Equipo' },
  },
  values: {
    type: 'values',
    hidden: false,
    eyebrow: 'Lo que nos importa',
    title: 'Nuestros valores',
    items: VALUE_ICONS.map((icon) => ({
      icon,
      title: 'Valor',
      text: 'Texto del valor',
    })),
  },
  brands: {
    type: 'brands',
    hidden: false,
    eyebrow: 'Marcas',
    title: 'Trabajamos con marcas que conoces',
    moreLabel: 'Ver todas las marcas',
  },
  closing: {
    type: 'closing',
    hidden: false,
    title: '¿Listo para pedir?',
    shop: { label: 'Ver productos', href: '/tienda/' },
    whatsappLabel: 'Escríbenos por WhatsApp',
  },
});

const faq = (anchor: string) => ({
  type: 'faq',
  hidden: false,
  anchor,
  eyebrow: 'Dudas',
  title: 'Preguntas',
  lead: 'Texto.',
  askLabel: 'Preguntar',
  askMessage: 'Hola.',
  items: [{ question: '¿Envían?', answer: 'Sí.' }],
});

const makeAbout = () => ({
  meta: {},
  sections: Object.values(sectionsOfAbout()) as object[],
});

const withSections = (...sections: object[]) => ({ meta: {}, sections });

/** The path and message of each problem of a file; none when it is valid. */
function issues(file: unknown, language: Language = 'es') {
  const result = aboutSchema(image, language).safeParse(file);
  return result.success
    ? []
    : result.error.issues.map((issue) => [issue.path.join('.'), issue.message]);
}

/** Whether a page with the story, changed as given, is accepted. */
const acceptsStory = (change: Record<string, unknown>) =>
  aboutSchema(image).safeParse(
    withSections({ ...sectionsOfAbout().story, ...change }),
  ).success;

const acceptsValues = (items: unknown[]) =>
  aboutSchema(image).safeParse(
    withSections(sectionsOfAbout().story, {
      ...sectionsOfAbout().values,
      items,
    }),
  ).success;

describe('aboutSchema', () => {
  it('parses a complete file without changing it', () => {
    expect(aboutSchema(image).parse(makeAbout())).toEqual(makeAbout());
  });

  it('takes a shared section between its own, with its own words', () => {
    const file = withSections(sectionsOfAbout().story, faq('preguntas'));
    expect(aboutSchema(image).parse(file)).toEqual(file);
  });

  it('has no hero section', () => {
    expect(
      aboutSchema(image).safeParse(
        withSections(sectionsOfAbout().story, { type: 'hero' }),
      ).success,
    ).toBe(false);
  });

  it('lets the story move down the list', () => {
    const { story, values } = sectionsOfAbout();
    expect(issues(withSections(values, story))).toEqual([]);
  });

  it.each([
    [
      'es',
      'Falta la sección "Historia": tiene el título principal de la página. Agrégala, una sola vez.',
    ],
    [
      'en',
      'The "Story" section is missing: it holds the main title of the page. Add it, once.',
    ],
  ] as const)('refuses a list without the story (%s)', (language, text) => {
    expect(issues(withSections(sectionsOfAbout().values), language)).toEqual([
      ['sections', text],
    ]);
  });

  it.each([
    [
      'es',
      'La sección "Historia" ya está en la página: tiene el título principal y va una sola vez. Quita esta.',
    ],
    [
      'en',
      'The "Story" section is already on the page: it holds the main title and goes once. Remove this one.',
    ],
  ] as const)('refuses a second story (%s)', (language, text) => {
    const { story } = sectionsOfAbout();
    expect(issues(withSections(story, story), language)).toEqual([
      ['sections.1.type', text],
    ]);
  });

  // A file written before the switch went, or by hand, can still carry it.
  it.each([true, false])(
    'drops "hidden: %s" from the story, which is then shown',
    (hidden) => {
      const story = { ...sectionsOfAbout().story, hidden };
      const { hidden: _gone, ...kept } = story;
      expect(aboutSchema(image).parse(withSections(story))).toEqual(
        withSections(kept),
      );
    },
  );

  it('offers no switch to hide the story, and says that it can move', () => {
    const schema = aboutSchema(image, 'en');
    const [story] = schema.shape.sections.element.options;
    expect(Object.keys(story.shape)).not.toContain('hidden');
    expect(story.description).toBe(
      'The story of the shop, with the main title of the page. It goes once. It can move in the list, but it is always shown.',
    );
    expect(
      aboutSchema(image).shape.sections.element.options[0].description,
    ).toContain('Puedes moverla en la lista, pero siempre se muestra.');
  });

  it('lets another section be hidden', () => {
    const { story, values } = sectionsOfAbout();
    expect(issues(withSections(story, { ...values, hidden: true }))).toEqual(
      [],
    );
  });

  it('refuses an anchor used twice on the page', () => {
    const { story } = sectionsOfAbout();
    expect(
      issues(withSections({ ...story, anchor: 'dudas' }, faq('dudas'))).map(
        ([path]) => path,
      ),
    ).toEqual(['sections.1.anchor']);
  });

  it('accepts a story without the photo', () => {
    const { image: _photo, ...story } = sectionsOfAbout().story;
    expect(aboutSchema(image).parse(withSections(story))).toEqual(
      withSections(story),
    );
  });

  it('reads the empty group a removed photo leaves as no photo', () => {
    const story = { ...sectionsOfAbout().story, image: {} };
    const [parsed] = aboutSchema(image).parse(withSections(story)).sections;
    expect(parsed?.type === 'story' && parsed.image).toBeUndefined();
  });

  it.each(['meta', 'sections'] as const)('requires the %s field', (key) => {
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
    expect(acceptsStory({ paragraphs })).toBe(accepted);
  });

  it.each([
    [0, false],
    [1, true],
    [2, true],
    [3, false],
  ])('with %i buttons: accepted is %s', (count, accepted) => {
    const buttons = Array.from({ length: count }, () => link);
    expect(acceptsStory({ buttons })).toBe(accepted);
  });

  it.each([
    [1, false],
    [2, true],
    [6, true],
    [7, false],
  ])('with %i values: accepted is %s', (count, accepted) => {
    const [first] = sectionsOfAbout().values.items;
    expect(acceptsValues(Array.from({ length: count }, () => first))).toBe(
      accepted,
    );
  });

  it.each(VALUE_ICONS)('has a drawing for the icon %s', (icon) => {
    expect(Object.hasOwn(ICON_PATHS, icon)).toBe(true);
  });

  const withIcon = (icon: string) =>
    sectionsOfAbout().values.items.map((value, i) =>
      i === 0 ? { ...value, icon } : value,
    );

  it.each(VALUE_ICONS)('accepts the icon %s', (icon) => {
    expect(acceptsValues(withIcon(icon))).toBe(true);
  });

  it.each(['Shield', 'star', ''])('rejects the icon "%s"', (icon) => {
    expect(acceptsValues(withIcon(icon))).toBe(false);
  });

  it('defaults the photo alt text to empty', () => {
    const story = {
      ...sectionsOfAbout().story,
      image: { src: '/about.jpg' },
    };
    const [parsed] = aboutSchema(image).parse(withSections(story)).sections;
    expect(parsed?.type === 'story' && parsed.image).toEqual({
      src: '/about.jpg',
      alt: '',
    });
  });

  it('says in the help of a shared section that it holds its own words', () => {
    const json = JSON.stringify(z.toJSONSchema(aboutSchema(image, 'en')));
    expect(json).toContain(
      'Frequently asked questions. It holds its own words: changing them here does not change the home page.',
    );
  });

  it('describes every field', () => {
    expect(undescribedFields(aboutSchema(image))).toEqual([]);
  });
});
