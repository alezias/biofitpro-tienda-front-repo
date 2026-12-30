import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { message, messages, requiredError } from './content-messages';
import { LANGUAGES, type Language } from './content-text';

const placeholders = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort();

describe('messages', () => {
  const entries = Object.entries(messages);

  it('has the messages an editor can see', () => {
    expect(Object.keys(messages).sort()).toEqual([
      'amountNegative',
      'anchorFormat',
      'anchorUsed',
      'bothOrNeither',
      'categoryNeeded',
      'comboLinkNoCombos',
      'copyLinkNotPage',
      'countryFormat',
      'helpList',
      'heroNeedsPackshots',
      'hiddenCategoryLink',
      'hiddenCategoryListLink',
      'hiddenInfoLink',
      'hiddenInfoListLink',
      'hiddenProductLink',
      'httpsUrlFormat',
      'linkFormat',
      'linkNotPage',
      'mainSectionMissing',
      'mainSectionRepeated',
      'menuEmpty',
      'menuFull',
      'menuList',
      'menuTooLong',
      'orWord',
      'orderPrefixFormat',
      'phoneFormat',
      'productRepeated',
      'required',
      'sectionRepeated',
      'serviceIdFormat',
      'skuCategoryMismatch',
      'skuCodeFormat',
      'skuExample',
      'skuFormat',
      'skuNextFree',
      'skuNextTip',
      'skuNoCategory',
      'skuNoSkuCode',
      'skuNotInFormat',
      'skuOwnerProduct',
      'skuOwnerVariant',
      'skuRepeated',
      'skuShape',
      'skuVariantOwner',
      'strayPrice',
      'textLinkNotPage',
      'tokenNotTaken',
      'tokenUnknown',
      'unsetStoreValue',
      'variantIdRepeated',
      'variantIdShared',
      'variantTitleNeeded',
      'verificationTokenFormat',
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

describe('requiredError', () => {
  const texts: Record<Language, string> = {
    es: 'Este campo es obligatorio: escribe un valor.',
    en: 'This field is required: enter a value.',
  };

  it.each(LANGUAGES)(
    'gives the required message in %s for a missing or empty text',
    (language) => {
      const schema = z
        .string(requiredError(language))
        .min(1, { ...requiredError(language), abort: true });
      expect(schema.safeParse(undefined).error?.issues[0]?.message).toBe(
        texts[language],
      );
      expect(schema.safeParse('').error?.issues.map((i) => i.message)).toEqual([
        texts[language],
      ]);
    },
  );

  it('keeps Zod’s own message for a value of the wrong type', () => {
    expect(
      z.string(requiredError('es')).safeParse(5).error?.issues[0]?.message,
    ).toBe('Invalid input: expected string, received number');
  });
});
