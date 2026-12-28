import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { comboProducts } from '../../home/catalog';
import { routes } from '../../routes';
import { undescribedFields } from '../shared';
import { homeSchema } from './home';

const image = () => z.string();

const repeat = <T>(count: number, make: (index: number) => T): T[] =>
  Array.from({ length: count }, (_, index) => make(index));

/** Paths of the blank descriptions in a JSON Schema, at any depth: list items and sections included. */
function blankDescriptions(node: unknown, path = 'copy'): string[] {
  if (typeof node !== 'object' || node === null) return [];
  const blank =
    'description' in node &&
    typeof node.description === 'string' &&
    node.description.trim() === ''
      ? [path]
      : [];
  return [
    ...blank,
    ...Object.entries(node).flatMap(([key, value]) =>
      blankDescriptions(value, `${path}.${key}`),
    ),
  ];
}

/** One complete section of each type, built fresh by each call so a test can change it. */
function sectionsOfEachType() {
  const link = { label: 'Ver', href: '/tienda/' };
  const head = { eyebrow: 'Antetítulo', title: 'Título *destacado*' };
  return {
    hero: {
      type: 'hero' as const,
      eyebrow: 'Antetítulo',
      headline: 'Título *destacado*',
      lead: 'Texto.',
      primaryButton: link,
      whatsappButtonLabel: 'Pedir por WhatsApp',
      chips: repeat(2, (index) => `Etiqueta ${index + 1}`),
      featuredProduct: 'whey-protein',
    },
    categories: {
      type: 'categories' as const,
      ...head,
      link,
      handles: repeat(8, (index) => `categoria-${index + 1}`),
    },
    featured: {
      type: 'featured' as const,
      ...head,
      link,
      products: repeat(8, (index) => `producto-${index + 1}`),
    },
    howToOrder: {
      type: 'howToOrder' as const,
      ...head,
      steps: repeat(3, (index) => ({
        number: `0${index + 1}`,
        title: 'Paso',
        text: 'Texto.',
      })),
      button: { label: 'Empezar' },
    },
    goals: {
      type: 'goals' as const,
      ...head,
      lead: 'Texto.',
      items: repeat(3, (index) => ({
        number: `0${index + 1}`,
        title: 'Meta',
        text: 'Texto.',
        link,
      })),
    },
    combos: {
      type: 'combos' as const,
      ...head,
      lead: 'Texto.',
      link,
    },
    faq: {
      type: 'faq' as const,
      ...head,
      lead: 'Texto.',
      askLabel: 'Preguntar',
      askMessage: 'Tengo una pregunta.',
      items: repeat(3, (index) => ({
        anchor: `pregunta-${index + 1}`,
        question: `Pregunta ${index + 1}`,
        answer: 'Respuesta.',
      })),
    },
    offers: {
      type: 'offers' as const,
      ...head,
      lead: 'Texto.',
      buttonLabel: 'Quiero recibir ofertas por WhatsApp',
      helper: 'Nota.',
    },
    social: {
      type: 'social' as const,
      ...head,
      lead: 'Texto.',
      instagram: {
        name: 'Instagram',
        followLabel: 'Seguir',
        profileLabel: 'Ver perfil',
        posts: repeat(6, () => ({})),
      },
      tiktok: {
        name: 'TikTok',
        followLabel: 'Seguir',
        fallbackLabel: 'Ver perfil',
      },
    },
  };
}

type Sections = ReturnType<typeof sectionsOfEachType>;
type SectionName = keyof Sections;

/** The paths of the fields that fail the schema; none when the copy is valid. */
function issuePaths(copy: unknown): string[] {
  const result = homeSchema(image).safeParse(copy);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.'));
}

/** A home copy with one section: the given one. */
const withSection = (section: unknown) => ({ meta: {}, sections: [section] });

/** Parses a home copy with one section and returns that section. */
function parseSection<N extends SectionName>(name: N, section: Sections[N]) {
  const copy = homeSchema(image).parse(withSection(section));
  const [parsed] = copy.sections;
  if (parsed?.type !== name) throw new Error(`expected a ${name} section`);
  return parsed as Extract<typeof parsed, { type: N }>;
}

const names = Object.keys(sectionsOfEachType()) as SectionName[];

/** Each list with a range: its path, its section, how to reach it, and the lowest and highest count. */
const lists: Array<
  [string, SectionName, (sections: Sections) => unknown[], number, number]
> = [
  ['chips', 'hero', (sections) => sections.hero.chips, 1, 3],
  ['handles', 'categories', (sections) => sections.categories.handles, 4, 12],
  ['steps', 'howToOrder', (sections) => sections.howToOrder.steps, 3, 5],
  ['items', 'goals', (sections) => sections.goals.items, 1, 4],
  ['items', 'faq', (sections) => sections.faq.items, 1, 12],
  ['products', 'featured', (sections) => sections.featured.products, 1, 8],
  [
    'instagram.posts',
    'social',
    (sections) => sections.social.instagram.posts,
    3,
    9,
  ],
];

/** A fresh section whose list has `count` items, each a copy of the list's first item. */
function withCount(
  name: SectionName,
  list: (sections: Sections) => unknown[],
  count: number,
): unknown {
  const sections = sectionsOfEachType();
  const items = list(sections);
  const [first] = items;
  items.splice(
    0,
    items.length,
    ...repeat(count, (index) => {
      if (name === 'faq') {
        return { ...(first as object), anchor: `pregunta-${index + 1}` };
      }
      // A product shows once in the featured list, so each copy names another one.
      return name === 'featured' ? `producto-${index + 1}` : first;
    }),
  );
  return sections[name];
}

describe('homeSchema', () => {
  it('parses a list with one section of each type, in list order', () => {
    const copy = homeSchema(image).parse({
      meta: {},
      sections: Object.values(sectionsOfEachType()),
    });

    expect(copy.sections.map((section) => section.type)).toEqual(names);
  });

  it.each(names)(
    'fills the defaults of a %s section: shown, no anchor',
    (name) => {
      const [section] = homeSchema(image).parse(
        withSection(sectionsOfEachType()[name]),
      ).sections;

      expect(section?.hidden).toBe(false);
      expect(section?.anchor).toBeUndefined();
    },
  );

  it('keeps hidden and anchor when they are set', () => {
    const faq = parseSection('faq', {
      ...sectionsOfEachType().faq,
      hidden: true,
      anchor: 'preguntas',
    } as Sections['faq']);

    expect(faq.hidden).toBe(true);
    expect(faq.anchor).toBe('preguntas');
  });

  it.each([
    'Preguntas',
    'con espacio',
    '-borde',
    'doble--guion',
    'fin-',
    'bajo_guion',
    '',
  ])('refuses the anchor "%s"', (anchor) => {
    expect(
      issuePaths(withSection({ ...sectionsOfEachType().faq, anchor })),
    ).toEqual(['sections.0.anchor']);
  });

  it.each(['lista-de-precios', 'a-b', 'faq2-pagos'])(
    'accepts the anchor "%s", with hyphens between letters, digits or single characters',
    (anchor) => {
      expect(
        issuePaths(withSection({ ...sectionsOfEachType().faq, anchor })),
      ).toEqual([]);
    },
  );

  it.each([
    ['es', 'Usa solo letras minúsculas sin tilde, números y guiones simples.'],
    ['en', 'Use lowercase letters, digits and single hyphens.'],
  ] as const)(
    'explains the anchor rule in the words the editor sees (%s)',
    (language, expected) => {
      const result = homeSchema(image, language).safeParse(
        withSection({ ...sectionsOfEachType().faq, anchor: 'Preguntas' }),
      );

      expect(
        result.error?.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      ).toEqual([['sections.0.anchor', expected]]);
    },
  );

  it('explains the anchor rule in Spanish when no language is given', () => {
    const result = homeSchema(image).safeParse(
      withSection({ ...sectionsOfEachType().faq, anchor: 'Preguntas' }),
    );

    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Usa solo letras minúsculas sin tilde, números y guiones simples.',
    ]);
  });

  it('refuses a question anchor that a section or another question already uses', () => {
    const { faq } = sectionsOfEachType();
    expect(
      issuePaths({
        meta: {},
        sections: [
          {
            ...faq,
            anchor: 'preguntas',
            items: [{ ...faq.items[0], anchor: 'preguntas' }, faq.items[1]],
          },
          {
            ...faq,
            items: [faq.items[0], { ...faq.items[1], anchor: 'pregunta-1' }],
          },
        ],
      }),
    ).toEqual(['sections.0.items.0.anchor', 'sections.1.items.1.anchor']);
  });

  it('accepts a question without an anchor, and parses it with none', () => {
    const { faq } = sectionsOfEachType();
    const { anchor: _anchor, ...withoutAnchor } = faq.items[0];
    const items = [withoutAnchor, faq.items[1], faq.items[2]];
    expect(issuePaths(withSection({ ...faq, items }))).toEqual([]);
    const parsed = parseSection('faq', { ...faq, items } as Sections['faq']);
    expect(parsed.items[0]?.anchor).toBeUndefined();
  });

  it.each([
    ['empty', ''],
    ['missing', undefined],
  ])(
    'accepts several questions with a %s anchor, without a clash',
    (_, anchor) => {
      const { faq } = sectionsOfEachType();
      const items = [
        { ...faq.items[0], anchor },
        { ...faq.items[1], anchor },
        faq.items[2],
      ];
      expect(issuePaths(withSection({ ...faq, items }))).toEqual([]);
    },
  );

  it('still refuses a repeated question anchor when other questions have none', () => {
    const { faq } = sectionsOfEachType();
    const items = [
      { ...faq.items[0], anchor: 'faq-pagos' },
      { ...faq.items[1], anchor: '' },
      { ...faq.items[2], anchor: 'faq-pagos' },
    ];
    expect(issuePaths(withSection({ ...faq, items }))).toEqual([
      'sections.0.items.2.anchor',
    ]);
  });

  it.each([
    'Preguntas',
    'con espacio',
    '-borde',
    'doble--guion',
    'fin-',
    'bajo_guion',
    'pagó',
    ' ',
    '-',
  ])('refuses the question anchor "%s"', (anchor) => {
    const { faq } = sectionsOfEachType();
    const items = [{ ...faq.items[0], anchor }, faq.items[1], faq.items[2]];
    expect(issuePaths(withSection({ ...faq, items }))).toEqual([
      'sections.0.items.0.anchor',
    ]);
  });

  it.each(['faq-pagos', 'a-b', 'faq2-demora', '1'])(
    'accepts the question anchor "%s"',
    (anchor) => {
      const { faq } = sectionsOfEachType();
      const items = [{ ...faq.items[0], anchor }, faq.items[1], faq.items[2]];
      expect(issuePaths(withSection({ ...faq, items }))).toEqual([]);
    },
  );

  it('accepts an empty list, a repeated type and any order', () => {
    const { faq, hero } = sectionsOfEachType();
    const otherQuestions = {
      ...faq,
      items: faq.items.map((item, index) => ({
        ...item,
        anchor: `otra-${index + 1}`,
      })),
    };

    expect(issuePaths({ meta: {}, sections: [] })).toEqual([]);
    expect(
      issuePaths({ meta: {}, sections: [faq, hero, otherQuestions] }),
    ).toEqual([]);
  });

  it('refuses a section of an unknown type', () => {
    expect(
      issuePaths(withSection({ ...sectionsOfEachType().faq, type: 'banner' })),
    ).toEqual(['sections.0.type']);
  });

  it('needs the sections list', () => {
    expect(issuePaths({ meta: {} })).toEqual(['sections']);
  });

  it('fills the hero defaults: lifestyle variant, video off, no pictures', () => {
    const sections = sectionsOfEachType();
    const hero = parseSection('hero', sections.hero);
    const social = parseSection('social', sections.social);
    const goals = parseSection('goals', sections.goals);

    expect(hero.variant).toBe('lifestyle');
    expect(hero.image).toBeUndefined();
    expect(social.instagram.posts[0]?.video).toBe(false);
    expect(goals.items[0]?.image).toBeUndefined();
  });

  it('leaves the TikTok covers empty when the copy gives none', () => {
    const social = parseSection('social', sectionsOfEachType().social);

    expect(social.tiktok.covers).toEqual([]);
  });

  it('takes up to six TikTok covers and refuses a seventh', () => {
    const withCovers = (count: number) => {
      const section = sectionsOfEachType().social;
      return withSection({
        ...section,
        tiktok: {
          ...section.tiktok,
          covers: repeat(count, (index) => ({
            src: `cover-${index}.jpg`,
            alt: '',
          })),
        },
      });
    };

    expect(issuePaths(withCovers(6))).toEqual([]);
    expect(issuePaths(withCovers(7))).toEqual(['sections.0.tiktok.covers']);
  });

  it('leaves the TikTok snapshots empty when the copy gives none', () => {
    const social = parseSection('social', sectionsOfEachType().social);

    expect(social.tiktok.snapshots).toEqual({});
  });

  it('takes either TikTok snapshot alone, or both', () => {
    const withSnapshots = (snapshots: unknown) => {
      const section = sectionsOfEachType().social;
      return withSection({
        ...section,
        tiktok: { ...section.tiktok, snapshots },
      });
    };
    const shot = { src: 'widget.png', alt: 'Vista previa.' };

    expect(issuePaths(withSnapshots({ mobile: shot }))).toEqual([]);
    expect(issuePaths(withSnapshots({ desktop: shot }))).toEqual([]);
    expect(issuePaths(withSnapshots({ mobile: shot, desktop: shot }))).toEqual(
      [],
    );
  });

  it('needs an image file in each TikTok snapshot that is given', () => {
    const section = sectionsOfEachType().social;
    const copy = withSection({
      ...section,
      tiktok: { ...section.tiktok, snapshots: { mobile: { alt: 'Vista.' } } },
    });

    expect(issuePaths(copy)).toEqual([
      'sections.0.tiktok.snapshots.mobile.src',
    ]);
  });

  it('gives a TikTok snapshot an empty alt text when alt is left out', () => {
    const section = sectionsOfEachType().social;
    const social = parseSection('social', {
      ...section,
      tiktok: {
        ...section.tiktok,
        snapshots: { desktop: { src: 'widget.png' } },
      },
    } as Sections['social']);

    expect(social.tiktok.snapshots.desktop?.alt).toBe('');
  });

  it('gives a picture an empty alt text when alt is left out', () => {
    const hero = parseSection('hero', {
      ...sectionsOfEachType().hero,
      image: { src: 'hero.jpg' },
    } as Sections['hero']);

    expect(hero.image).toEqual({ src: 'hero.jpg', alt: '' });
  });

  it('accepts the two hero variants and no other', () => {
    const { hero } = sectionsOfEachType();

    expect(
      parseSection('hero', {
        ...hero,
        variant: 'producto',
        packshots: ['whey'],
      } as Sections['hero']).variant,
    ).toBe('producto');
    expect(issuePaths(withSection({ ...hero, variant: 'otra' }))).toEqual([
      'sections.0.variant',
    ]);
  });

  it.each(lists)(
    'takes %s of a %s section from %i to %i items, and refuses one beyond either end',
    (path, name, list, min, max) => {
      expect(issuePaths(withSection(withCount(name, list, min)))).toEqual([]);
      expect(issuePaths(withSection(withCount(name, list, max)))).toEqual([]);
      expect(issuePaths(withSection(withCount(name, list, min - 1)))).toEqual([
        `sections.0.${path}`,
      ]);
      expect(issuePaths(withSection(withCount(name, list, max + 1)))).toEqual([
        `sections.0.${path}`,
      ]);
    },
  );

  it.each([
    [
      'es',
      'El ancla "preguntas" ya la usa otra sección. Cada ancla se usa una sola vez: elige otra.',
    ],
    [
      'en',
      'The anchor "preguntas" is already used by another section; each anchor is used once.',
    ],
  ] as const)(
    'refuses an anchor used by an earlier section, and names the second one (%s)',
    (language, expected) => {
      const { faq, goals, hero } = sectionsOfEachType();
      const copy = {
        meta: {},
        sections: [
          { ...faq, anchor: 'preguntas' },
          { ...goals, anchor: 'metas' },
          { ...hero, anchor: 'preguntas' },
        ],
      };
      const result = homeSchema(image, language).safeParse(copy);

      expect(result.success).toBe(false);
      expect(
        result.error?.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      ).toEqual([['sections.2.anchor', expected]]);
    },
  );

  it('accepts different anchors and several sections without one', () => {
    const { faq, goals, hero } = sectionsOfEachType();

    expect(
      issuePaths({
        meta: {},
        sections: [
          { ...faq, anchor: 'preguntas' },
          goals,
          hero,
          { ...goals, anchor: 'metas' },
        ],
      }),
    ).toEqual([]);
  });

  it.each([
    [
      'es',
      'La portada de tipo "producto" necesita uno o dos productos: agrégalos en "Productos de portada".',
    ],
    [
      'en',
      'The producto hero needs one or two packshots: add product handles under packshots.',
    ],
  ] as const)(
    'refuses the producto hero without packshots, and names the field (%s)',
    (language, expected) => {
      const { hero } = sectionsOfEachType();
      const result = homeSchema(image, language).safeParse(
        withSection({ ...hero, variant: 'producto' }),
      );

      expect(
        result.error?.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      ).toEqual([['sections.0.packshots', expected]]);
    },
  );

  it('names the field the message points at by the Spanish label the form shows', () => {
    const json = z.toJSONSchema(homeSchema(image), {
      io: 'input',
    }) as unknown as {
      properties: { sections: { items: { oneOf: Branch[] } } };
    };
    const hero = json.properties.sections.items.oneOf.find(
      (branch) => branch.properties.type.const === 'hero',
    );

    expect(hero?.properties.packshots?.title).toBe('Productos de portada');
  });

  it('takes the producto hero with packshots, and the lifestyle hero without them', () => {
    const { hero } = sectionsOfEachType();

    expect(
      issuePaths(
        withSection({ ...hero, variant: 'producto', packshots: ['whey'] }),
      ),
    ).toEqual([]);
    expect(issuePaths(withSection({ ...hero, variant: 'lifestyle' }))).toEqual(
      [],
    );
  });

  it.each([1, 2])('takes the producto hero with %i packshot(s)', (count) => {
    const { hero } = sectionsOfEachType();

    expect(
      issuePaths(
        withSection({
          ...hero,
          variant: 'producto',
          packshots: repeat(count, () => 'whey'),
        }),
      ),
    ).toEqual([]);
  });

  it.each([0, 3])(
    'refuses the producto hero with %i packshots: it takes one or two',
    (count) => {
      const { hero } = sectionsOfEachType();

      expect(
        issuePaths(
          withSection({
            ...hero,
            variant: 'producto',
            packshots: repeat(count, () => 'whey'),
          }),
        ),
      ).toEqual(['sections.0.packshots']);
    },
  );

  it.each([
    [
      'es',
      'El producto "omega-3" ya está en la lista. Cada producto se muestra una sola vez: quítalo o elige otro.',
    ],
    [
      'en',
      'The product "omega-3" is already in the list; each product shows once.',
    ],
  ] as const)(
    'refuses a product listed twice in the featured list, and names it (%s)',
    (language, expected) => {
      const { featured } = sectionsOfEachType();
      const refs = z
        .string()
        .transform((id) => ({ collection: 'products', id }));

      for (const product of [z.string(), refs]) {
        const result = homeSchema(image, language, {
          product,
          category: z.string(),
        }).safeParse(
          withSection({
            ...featured,
            products: ['omega-3', 'whey', 'omega-3'],
          }),
        );

        expect(
          result.error?.issues.map((issue) => [
            issue.path.join('.'),
            issue.message,
          ]),
        ).toEqual([['sections.0.products.2', expected]]);
      }
    },
  );

  it('reports the anchor and packshot rules as custom issues', () => {
    const { faq, goals, hero } = sectionsOfEachType();
    const duplicate = homeSchema(image).safeParse({
      meta: {},
      sections: [
        { ...faq, anchor: 'preguntas' },
        { ...goals, anchor: 'metas' },
        { ...hero, anchor: 'preguntas' },
      ],
    });
    const noPackshots = homeSchema(image).safeParse(
      withSection({ ...hero, variant: 'producto' }),
    );

    expect(
      duplicate.error?.issues.map((issue) => [
        issue.path.join('.'),
        issue.code,
      ]),
    ).toEqual([['sections.2.anchor', 'custom']]);
    expect(
      noPackshots.error?.issues.map((issue) => [
        issue.path.join('.'),
        issue.code,
      ]),
    ).toEqual([['sections.0.packshots', 'custom']]);
  });

  it.each(names)('keeps every field the copy gives a %s section', (name) => {
    const section = sectionsOfEachType()[name];
    const [parsed] = homeSchema(image).parse(withSection(section)).sections;

    expect(parsed).toMatchObject(section);
  });

  it('needs a label and an address on every link', () => {
    const { hero } = sectionsOfEachType();

    expect(
      issuePaths(withSection({ ...hero, primaryButton: { label: 'Ver' } })),
    ).toEqual(['sections.0.primaryButton.href']);
  });

  it('gives every list item and section a non-blank explanation, not only the fields', () => {
    expect(blankDescriptions(z.toJSONSchema(homeSchema(image)))).toEqual([]);
  });

  it.each([
    ['es', true],
    ['en', false],
  ] as const)(
    'labels and describes every field in %s, so the CMS and the glossary have them',
    (language, requireTitle) => {
      const schema = homeSchema(image, language);
      const branches = schema.shape.sections.element.options;

      expect(undescribedFields(schema, requireTitle)).toEqual([]);
      expect(branches).toHaveLength(names.length);
      for (const branch of branches) {
        expect(undescribedFields(branch, requireTitle)).toEqual([]);
      }
    },
  );

  it('gives the section kind, hidden and anchor a Spanish label in every branch, as plain fields', () => {
    const branches = homeSchema(image).shape.sections.element.options;

    for (const branch of branches) {
      expect(branch.shape.type.meta()?.title).toBe('Tipo de sección');
      expect(branch.shape.hidden.meta()?.title).toBe('Oculta');
      expect(branch.shape.anchor.meta()?.title).toBe('Ancla');
    }
  });
});

describe('the catalog links', () => {
  const refTo = (collection: string) =>
    z
      .string()
      .transform((id) => ({ collection, id }))
      .meta({ collection });
  const refs = { product: refTo('products'), category: refTo('categories') };

  it('parses them with the reference types given, which keep their mark under the field labels', () => {
    const { categories, featured, hero } = sectionsOfEachType();
    const schema = homeSchema(image, 'es', refs);
    const { sections } = schema.parse({
      meta: {},
      sections: [{ ...hero, packshots: ['omega-3'] }, categories, featured],
    });

    expect(sections[0]).toMatchObject({
      featuredProduct: { collection: 'products', id: 'whey-protein' },
      packshots: [{ collection: 'products', id: 'omega-3' }],
    });
    expect(sections[1]).toMatchObject({
      handles: categories.handles.map((id) => ({
        collection: 'categories',
        id,
      })),
    });
    expect(sections[2]).toMatchObject({
      products: featured.products.map((id) => ({
        collection: 'products',
        id,
      })),
    });
    const json = JSON.stringify(z.toJSONSchema(schema, { io: 'input' }));
    expect(json.match(/"collection":"products"/g)).toHaveLength(3);
    expect(json.match(/"collection":"categories"/g)).toHaveLength(1);
    const [empty] = schema.parse(
      withSection({ ...hero, featuredProduct: '' }),
    ).sections;
    expect(empty).toHaveProperty('featuredProduct', undefined);
  });
});

describe('the combos section description', () => {
  it('states the cap the section applies, and the cap is the one the catalog applies', () => {
    const combos = homeSchema(image, 'en').shape.sections.element.options.find(
      (branch) => branch.shape.type.value === 'combos',
    );
    expect(combos?.meta()?.description).toContain('shows at most 3');
    const products = Array.from({ length: 4 }, (_, index) => ({
      handle: `c${index}`,
      isCombo: true,
    }));
    expect(comboProducts(products as never)).toHaveLength(3);
  });

  it('names {store} in the question message', () => {
    const json = JSON.stringify(z.toJSONSchema(homeSchema(image, 'en')));
    expect(json).toContain('with the question button. Placeholder: {store}.');
  });

  it('names {store} in the Spanish question message', () => {
    const json = JSON.stringify(z.toJSONSchema(homeSchema(image)));
    expect(json).toContain('Conserva {store}: el sitio lo reemplaza');
  });
});

/** The parts of a section branch of the JSON Schema the tests read. */
interface Branch {
  properties: Record<
    string,
    { title?: string; description?: string; const?: string }
  >;
}

describe('src/content/pages/home.yaml', () => {
  const file = fileURLToPath(
    new URL('../../../content/pages/home.yaml', import.meta.url),
  );
  const copy = homeSchema(image).parse(load(readFileSync(file, 'utf8')));

  it('parses, with every section type shown once', () => {
    expect(copy.sections.filter((section) => !section.hidden)).toHaveLength(
      names.length,
    );
    expect(new Set(copy.sections.map((section) => section.type))).toEqual(
      new Set(names),
    );
  });

  it('gives both TikTok widget screenshots, which sit under their fixed file names', () => {
    const social = copy.sections.find((section) => section.type === 'social');
    if (social?.type !== 'social') throw new Error('expected a social section');

    expect(social.tiktok.snapshots.mobile?.src).toContain('widget-mobile.png');
    expect(social.tiktok.snapshots.desktop?.src).toContain(
      'widget-desktop.png',
    );
  });

  it('lists the social section before the goals section', () => {
    const types = copy.sections.map((section) => section.type);

    expect(types.indexOf('social')).toBeLessThan(types.indexOf('goals'));
  });

  it('has the section the footer links to: anchor "preguntas"', () => {
    const footerAnchor = routes.faq().split('#')[1];

    expect(footerAnchor).toBe('preguntas');
    expect(copy.sections.map((section) => section.anchor)).toContain(
      footerAnchor,
    );
  });
});
