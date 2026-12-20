import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  fieldMeta,
  LANGUAGES,
  labeler,
} from './content-text';

const helpOnly: FieldText = {
  es: ['Ciudad', 'Ciudad del pie de página.'],
  en: 'City line of the footer.',
};
const withTitle: FieldText = {
  es: ['Ciudad', 'Ciudad del pie de página.'],
  en: ['City', 'City line of the footer.'],
};

describe('LANGUAGES and DEFAULT_LANGUAGE', () => {
  it('has Spanish and English, and Spanish is the default', () => {
    expect([...LANGUAGES]).toEqual(['es', 'en']);
    expect(DEFAULT_LANGUAGE).toBe('es');
  });
});

describe('fieldMeta', () => {
  it('gives the Spanish label and help for es', () => {
    expect(fieldMeta(helpOnly, 'es')).toStrictEqual({
      title: 'Ciudad',
      description: 'Ciudad del pie de página.',
    });
  });

  it('gives the English help alone, with no title key, when there is no English label', () => {
    const result = fieldMeta(helpOnly, 'en');
    expect(result).toStrictEqual({ description: 'City line of the footer.' });
    expect(Object.hasOwn(result, 'title')).toBe(false);
  });

  it('gives the English label and help when both are written', () => {
    expect(fieldMeta(withTitle, 'en')).toStrictEqual({
      title: 'City',
      description: 'City line of the footer.',
    });
  });

  it('never mixes the languages', () => {
    expect(fieldMeta(withTitle, 'es').description).not.toBe(
      fieldMeta(withTitle, 'en').description,
    );
    expect(fieldMeta(withTitle, 'es').title).not.toBe(
      fieldMeta(withTitle, 'en').title,
    );
  });
});

describe('labeler', () => {
  it('puts the Spanish title and help in the JSON Schema of a field', () => {
    const field = labeler('es')(z.string(), helpOnly);
    expect(z.toJSONSchema(field)).toMatchObject({
      type: 'string',
      title: 'Ciudad',
      description: 'Ciudad del pie de página.',
    });
  });

  it('puts only the English help in the JSON Schema when there is no English label', () => {
    const json = z.toJSONSchema(labeler('en')(z.string(), helpOnly));
    expect(json.description).toBe('City line of the footer.');
    expect(Object.hasOwn(json, 'title')).toBe(false);
  });

  it('keeps the field checks and the label through optional', () => {
    const field = z.object({
      city: labeler('es')(z.string().min(2), helpOnly).optional(),
    });
    expect(field.safeParse({ city: 'a' }).success).toBe(false);
    expect(field.safeParse({}).success).toBe(true);
    const json = z.toJSONSchema(field) as unknown as {
      properties: { city: { title?: string; description?: string } };
    };
    expect(json.properties.city.title).toBe('Ciudad');
    expect(json.properties.city.description).toBe('Ciudad del pie de página.');
  });
});
