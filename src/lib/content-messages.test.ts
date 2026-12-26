import { describe, expect, it } from 'vitest';
import { LANGUAGES } from './content-text';
import { message, messages } from './content-messages';

const placeholders = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort();

describe('messages', () => {
  const entries = Object.entries(messages);

  it('has the messages an editor can see', () => {
    expect(Object.keys(messages).sort()).toEqual([
      'anchorFormat',
      'anchorUsed',
      'heroNeedsPackshots',
      'productRepeated',
      'skuCodeFormat',
      'skuFormat',
      'strayPrice',
      'tokenNotTaken',
      'tokenUnknown',
    ]);
  });

  it.each(entries)('%s exists in both languages', (_name, text) => {
    for (const language of LANGUAGES) {
      expect(text[language].trim()).not.toBe('');
    }
    expect(Object.keys(text).sort()).toEqual([...LANGUAGES].sort());
  });

  it.each(entries)(
    '%s has the same placeholders in both languages',
    (_name, text) => {
      expect(placeholders(text.es)).toEqual(placeholders(text.en));
    },
  );

  it.each(entries)('%s reads differently in each language', (_name, text) => {
    expect(text.es).not.toBe(text.en);
  });
});

describe('message', () => {
  it('fills the placeholders in the language asked for', () => {
    expect(message('anchorUsed', 'es', { anchor: 'preguntas' })).toBe(
      'El ancla "preguntas" ya la usa otra sección. Cada ancla se usa una sola vez: elige otra.',
    );
    expect(message('anchorUsed', 'en', { anchor: 'preguntas' })).toBe(
      'The anchor "preguntas" is already used by another section; each anchor is used once.',
    );
  });

  it('gives a message with no placeholder as it is', () => {
    expect(message('anchorFormat', 'en')).toBe(
      'Use lowercase letters, digits and single hyphens.',
    );
    expect(message('anchorFormat', 'es')).toBe(
      'Usa solo letras minúsculas sin tilde, números y guiones simples.',
    );
  });

  it('leaves a placeholder in place when no value is given for it', () => {
    expect(message('anchorUsed', 'en')).toContain('"{anchor}"');
  });
});
