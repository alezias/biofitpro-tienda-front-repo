import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { undescribedFields } from '../shared';
import { homeSchema } from './home';

const image = () => z.string();

const repeat = <T>(count: number, make: (index: number) => T): T[] =>
  Array.from({ length: count }, (_, index) => make(index));

/** A complete home copy, built fresh by each test so the test can change it. */
function homeCopy() {
  const link = { label: 'Ver', href: '/tienda/' };
  const head = { eyebrow: 'Antetítulo', title: 'Título *destacado*' };
  return {
    meta: {},
    hero: {
      eyebrow: 'Antetítulo',
      headline: 'Título *destacado*',
      lead: 'Texto.',
      primaryButton: link,
      whatsappButtonLabel: 'Pedir por WhatsApp',
      chips: repeat(2, (index) => `Etiqueta ${index + 1}`),
    },
    categories: {
      ...head,
      link,
      handles: repeat(8, (index) => `categoria-${index + 1}`),
    },
    featured: { ...head, link },
    howToOrder: {
      ...head,
      steps: repeat(4, (index) => ({
        number: `0${index + 1}`,
        title: 'Paso',
        text: 'Texto.',
      })),
      button: { label: 'Empezar' },
    },
    goals: {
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
      ...head,
      lead: 'Texto.',
      link,
      buttonLabel: 'Pedir combo',
      orderTemplate: 'Pedido de {title}.',
    },
    faq: {
      ...head,
      lead: 'Texto.',
      askLabel: 'Preguntar',
      askMessage: 'Tengo una pregunta.',
      items: repeat(3, (index) => ({
        question: `Pregunta ${index + 1}`,
        answer: 'Respuesta.',
      })),
    },
    offers: {
      ...head,
      lead: 'Texto.',
      fieldLabel: 'Tu WhatsApp',
      placeholder: '09XXXXXXXX',
      buttonLabel: 'Quiero recibir ofertas',
      helper: 'Nota.',
      invalidMessage: 'Número no válido.',
    },
    social: {
      ...head,
      lead: 'Texto.',
      instagram: {
        followLabel: 'Seguir',
        profileLabel: 'Ver perfil',
        posts: repeat(6, () => ({})),
      },
      tiktok: { followLabel: 'Seguir', fallbackLabel: 'Ver perfil' },
    },
  };
}

type Copy = ReturnType<typeof homeCopy>;

/** The paths of the fields that fail the schema; none when the copy is valid. */
function issuePaths(copy: unknown): string[] {
  const result = homeSchema(image).safeParse(copy);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.'));
}

const lists: Array<[string, (copy: Copy) => unknown[]]> = [
  ['hero.chips', (copy) => copy.hero.chips],
  ['categories.handles', (copy) => copy.categories.handles],
  ['howToOrder.steps', (copy) => copy.howToOrder.steps],
  ['goals.items', (copy) => copy.goals.items],
  ['faq.items', (copy) => copy.faq.items],
  ['social.instagram.posts', (copy) => copy.social.instagram.posts],
];

describe('homeSchema', () => {
  it('parses a complete copy and fills the defaults', () => {
    const copy = homeSchema(image).parse(homeCopy());

    expect(copy.heroVariant).toBe('lifestyle');
    expect(copy.social.instagram.posts[0].video).toBe(false);
    expect(copy.hero.image).toBeUndefined();
    expect(copy.goals.items[0].image).toBeUndefined();
  });

  it('gives a picture an empty alt text when alt is left out', () => {
    const base = homeCopy();
    const copy = homeSchema(image).parse({
      ...base,
      hero: { ...base.hero, image: { src: 'hero.jpg' } },
    });

    expect(copy.hero.image).toEqual({ src: 'hero.jpg', alt: '' });
  });

  it('accepts the two hero variants and no other', () => {
    const base = homeCopy();

    expect(
      homeSchema(image).parse({ ...base, heroVariant: 'producto' }).heroVariant,
    ).toBe('producto');
    expect(issuePaths({ ...base, heroVariant: 'otra' })).toEqual([
      'heroVariant',
    ]);
  });

  it.each(lists)('needs exactly the number of items in %s', (path, list) => {
    const short = homeCopy();
    list(short).pop();
    const long = homeCopy();
    list(long).push(list(long)[0]);

    expect(issuePaths(short)).toEqual([path]);
    expect(issuePaths(long)).toEqual([path]);
    expect(issuePaths(homeCopy())).toEqual([]);
  });

  it('needs a label and an address on every link', () => {
    const base = homeCopy();
    const hero = { ...base.hero, primaryButton: { label: 'Ver' } };

    expect(issuePaths({ ...base, hero })).toEqual(['hero.primaryButton.href']);
  });

  it('needs every section', () => {
    const { faq: _faq, ...withoutFaq } = homeCopy();

    expect(issuePaths(withoutFaq)).toEqual(['faq']);
  });

  it('describes every field, so the glossary has its explanation', () => {
    expect(undescribedFields(homeSchema(image))).toEqual([]);
  });
});
