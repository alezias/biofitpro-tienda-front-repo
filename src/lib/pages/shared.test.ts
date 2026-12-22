import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { LANGUAGES, type Language } from '../content-text';
import { sharedFields, undescribedFields } from './shared';

const labelled = (language: Language) => sharedFields(language);

/** A field labelled in both languages, for the walker tests. */
const field = (language: Language) =>
  labelled(language).text({
    es: ['Título', 'Título de la página.'],
    en: ['Title', 'Heading of the page.'],
  });

describe('text', () => {
  it('is a string field with its Spanish label and help by default language es', () => {
    const { text } = labelled('es');
    const schema = text({
      es: ['Título', 'Título de la página.'],
      en: 'Heading of the page.',
    });
    expect(schema.meta()).toEqual({
      title: 'Título',
      description: 'Título de la página.',
    });
    expect(schema.parse('Hola')).toBe('Hola');
  });

  it('takes the English help, without a label, for en', () => {
    const { text } = labelled('en');
    const schema = text({
      es: ['Título', 'Título de la página.'],
      en: 'Heading of the page.',
    });
    expect(schema.meta()).toEqual({ description: 'Heading of the page.' });
  });
});

describe('link', () => {
  it.each(LANGUAGES)('needs a label and an href (%s)', (language) => {
    const link = labelled(language).link({
      es: ['Botón', 'Un botón.'],
      en: 'A button.',
    });
    expect(link.parse({ label: 'Tienda', href: '/tienda/' })).toEqual({
      label: 'Tienda',
      href: '/tienda/',
    });
    expect(link.safeParse({ label: 'Tienda' }).success).toBe(false);
    expect(link.safeParse({ href: '/tienda/' }).success).toBe(false);
  });

  it('labels the link and its two fields in Spanish', () => {
    const link = labelled('es').link({
      es: ['Botón', 'Un botón.'],
      en: 'A button.',
    });
    expect(link.meta()).toEqual({ title: 'Botón', description: 'Un botón.' });
    expect(link.shape.label.meta()?.title).toBe('Texto');
    expect(link.shape.href.meta()?.title).toBe('Enlace');
  });
});

describe('meta', () => {
  it.each(LANGUAGES)(
    'takes an empty block and optional title and description (%s)',
    (language) => {
      const { meta } = labelled(language);
      expect(meta.parse({})).toEqual({});
      expect(meta.parse({ title: 'T', description: 'D' })).toEqual({
        title: 'T',
        description: 'D',
      });
    },
  );

  it('says in both languages that the site adds the store name to the page name', () => {
    for (const language of LANGUAGES) {
      expect(
        labelled(language).meta.shape.title.unwrap().meta()?.description,
      ).toContain(language === 'es' ? 'agrega al final' : 'adds the separator');
    }
  });
});

describe('picture', () => {
  it.each(LANGUAGES)(
    'builds the src from the image factory and defaults the alt text to empty (%s)',
    (language) => {
      const image = () => z.string();
      const picture = labelled(language).picture(image, {
        es: ['Foto', 'Una foto.'],
        en: 'A photo.',
      });
      expect(picture.parse({ src: '/a.jpg' })).toEqual({
        src: '/a.jpg',
        alt: '',
      });
      expect(picture.parse({ src: '/a.jpg', alt: 'Taza' })).toEqual({
        src: '/a.jpg',
        alt: 'Taza',
      });
    },
  );

  it('labels the image and its two fields in Spanish', () => {
    const picture = labelled('es').picture(() => z.string(), {
      es: ['Foto', 'Una foto.'],
      en: 'A photo.',
    });
    expect(picture.meta()?.title).toBe('Foto');
    expect(picture.shape.src.meta()?.title).toBe('Imagen');
    expect(picture.shape.alt.meta()?.title).toBe('Texto alternativo');
  });
});

describe('undescribedFields', () => {
  it('is empty when every field has a label and help', () => {
    expect(undescribedFields(z.object({ a: field('es') }))).toEqual([]);
  });

  it('names a field with an empty description', () => {
    expect(
      undescribedFields(
        z.object({ a: z.string().meta({ title: 'A', description: '' }) }),
      ),
    ).toEqual(['a']);
  });

  it('names a field whose description is only spaces', () => {
    expect(
      undescribedFields(
        z.object({ a: z.string().meta({ title: 'A', description: '   ' }) }),
      ),
    ).toEqual(['a']);
  });

  it('names a field without a description', () => {
    expect(
      undescribedFields(z.object({ a: z.string().meta({ title: 'A' }) })),
    ).toEqual(['a']);
  });

  it('names a field with no label', () => {
    expect(
      undescribedFields(
        z.object({ a: z.string().meta({ description: 'Ayuda.' }) }),
      ),
    ).toEqual(['a']);
  });

  it('names a field with an empty label', () => {
    expect(
      undescribedFields(
        z.object({ a: z.string().meta({ title: '', description: 'Ayuda.' }) }),
      ),
    ).toEqual(['a']);
  });

  it('names a field whose label is only spaces', () => {
    expect(
      undescribedFields(
        z.object({
          a: z.string().meta({ title: '  ', description: 'Ayuda.' }),
        }),
      ),
    ).toEqual(['a']);
  });

  it('names a field with neither a label nor a description', () => {
    expect(undescribedFields(z.object({ a: z.string() }))).toEqual(['a']);
  });

  it('accepts a field with help and no label when the label is not required', () => {
    const schema = z.object({
      a: z.string().meta({ description: 'Ayuda.' }),
      b: z.string(),
    });
    expect(undescribedFields(schema, false)).toEqual(['b']);
  });

  it('reads a labelled optional field as labelled', () => {
    expect(undescribedFields(z.object({ a: field('es').optional() }))).toEqual(
      [],
    );
  });

  it('reads a labelled field with a default as labelled', () => {
    expect(
      undescribedFields(
        z.object({
          a: z.string().default('').meta({ title: 'A', description: 'Ayuda.' }),
        }),
      ),
    ).toEqual([]);
  });

  it('names a field inside a group by its dotted path', () => {
    expect(
      undescribedFields(
        z.object({
          outer: z
            .object({ inner: z.string() })
            .meta({ title: 'O', description: 'Grupo.' }),
        }),
      ),
    ).toEqual(['outer.inner']);
  });

  it('names a field inside a list item with [] in its path', () => {
    expect(
      undescribedFields(
        z.object({
          list: z
            .array(z.object({ x: z.string() }))
            .meta({ title: 'L', description: 'Lista.' }),
        }),
      ),
    ).toEqual(['list[].x']);
  });

  it('does not require a label or help on the list items themselves', () => {
    expect(
      undescribedFields(
        z.object({
          list: z
            .array(z.object({ x: field('es') }))
            .meta({ title: 'L', description: 'Lista.' }),
        }),
      ),
    ).toEqual([]);
  });

  it('names a field of each branch of a union, with the branch value in its path', () => {
    const branch = <K extends string>(kind: K, named: boolean) =>
      z.object({
        kind: z.literal(kind).meta({ title: 'Tipo', description: 'El tipo.' }),
        name: named ? field('es') : z.string(),
      });
    expect(
      undescribedFields(
        z.discriminatedUnion('kind', [
          branch('uno', true),
          branch('dos', false),
        ]),
      ),
    ).toEqual(['<dos>.name']);
  });

  it('reads the branches of a union inside a list', () => {
    const branch = <K extends string>(type: K, named: boolean) =>
      z.object({
        type: z.literal(type).meta({ title: 'Tipo', description: 'El tipo.' }),
        name: named ? field('es') : z.string(),
      });
    const schema = z.object({
      sections: z
        .array(
          z.discriminatedUnion('type', [branch('a', false), branch('b', true)]),
        )
        .meta({ title: 'S', description: 'Secciones.' }),
    });
    expect(undescribedFields(schema)).toEqual(['sections[]<a>.name']);
  });

  it('reads both objects of a plain union, which the JSON schema writes as anyOf', () => {
    const schema = z.union([
      z.object({ title: field('es'), text: field('es') }),
      z.object({
        title: field('es'),
        note: z.string().meta({ title: 'Nota' }),
      }),
    ]);
    expect(undescribedFields(schema)).toEqual(['note']);
  });

  it('is empty for a plain union whose objects are all labelled and described', () => {
    const schema = z.union([
      z.object({ title: field('es'), text: field('es') }),
      z.object({ title: field('es'), note: field('es') }),
    ]);
    expect(undescribedFields(schema)).toEqual([]);
  });
});
