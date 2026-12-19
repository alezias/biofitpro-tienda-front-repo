import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import {
  link,
  meta,
  picture,
  text,
  textBlock,
  undescribedFields,
} from './shared';

describe('text', () => {
  it('is a string field with its explanation', () => {
    expect(text('Heading.').description).toBe('Heading.');
    expect(text('Heading.').parse('Hola')).toBe('Hola');
  });
});

describe('link', () => {
  it('needs a label and an href', () => {
    expect(link.parse({ label: 'Tienda', href: '/tienda/' })).toEqual({
      label: 'Tienda',
      href: '/tienda/',
    });
    expect(link.safeParse({ label: 'Tienda' }).success).toBe(false);
    expect(link.safeParse({ href: '/tienda/' }).success).toBe(false);
  });
});

describe('meta', () => {
  it('takes an empty block and optional title and description', () => {
    expect(meta.parse({})).toEqual({});
    expect(meta.parse({ title: 'T', description: 'D' })).toEqual({
      title: 'T',
      description: 'D',
    });
  });
});

describe('textBlock', () => {
  it('needs a heading and a paragraph', () => {
    expect(textBlock.parse({ title: 'A', text: 'B' })).toEqual({
      title: 'A',
      text: 'B',
    });
    expect(textBlock.safeParse({ title: 'A' }).success).toBe(false);
  });
});

describe('picture', () => {
  it('builds the src from the image factory and defaults the alt text to empty', () => {
    const image = () => z.string();
    expect(picture(image).parse({ src: '/a.jpg' })).toEqual({
      src: '/a.jpg',
      alt: '',
    });
    expect(picture(image).parse({ src: '/a.jpg', alt: 'Taza' })).toEqual({
      src: '/a.jpg',
      alt: 'Taza',
    });
  });
});

describe('undescribedFields', () => {
  it('is empty when every field is described', () => {
    expect(undescribedFields(z.object({ a: text('A') }))).toEqual([]);
  });

  it('names a field with an empty description', () => {
    expect(undescribedFields(z.object({ a: z.string().describe('') }))).toEqual(
      ['a'],
    );
  });

  it('names a field whose description is only spaces', () => {
    expect(
      undescribedFields(z.object({ a: z.string().describe('   ') })),
    ).toEqual(['a']);
  });

  it('names a field without a description', () => {
    expect(undescribedFields(z.object({ a: z.string() }))).toEqual(['a']);
  });

  it('reads a described optional field as described', () => {
    expect(undescribedFields(z.object({ a: text('A').optional() }))).toEqual(
      [],
    );
  });

  it('reads a described field with a default as described', () => {
    expect(
      undescribedFields(z.object({ a: z.string().default('').describe('A') })),
    ).toEqual([]);
  });

  it('names a field inside a group by its dotted path', () => {
    expect(
      undescribedFields(
        z.object({ outer: z.object({ inner: z.string() }).describe('O') }),
      ),
    ).toEqual(['outer.inner']);
  });

  it('names a field inside a list item with [] in its path', () => {
    expect(
      undescribedFields(
        z.object({ list: z.array(z.object({ x: z.string() })).describe('L') }),
      ),
    ).toEqual(['list[].x']);
  });

  it('does not require a description on the list items themselves', () => {
    expect(
      undescribedFields(
        z.object({ list: z.array(z.object({ x: text('X') })).describe('L') }),
      ),
    ).toEqual([]);
  });
});
