import { afterEach, describe, expect, it, vi } from 'vitest';
import { contentLanguage, rawValue } from './content-language';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('rawValue', () => {
  it('reads process.env before import.meta.env', () => {
    expect(rawValue({ CMS_LANGUAGE: 'en' }, { CMS_LANGUAGE: 'es' })).toBe('en');
  });

  it('reads import.meta.env when process.env has none', () => {
    expect(rawValue({}, { CMS_LANGUAGE: 'en' })).toBe('en');
  });
});

describe('contentLanguage', () => {
  it('is Spanish when nothing is given', () => {
    expect(contentLanguage(undefined)).toBe('es');
  });

  it('is Spanish when the value is empty', () => {
    expect(contentLanguage('')).toBe('es');
  });

  it('is Spanish for es and English for en', () => {
    expect(contentLanguage('es')).toBe('es');
    expect(contentLanguage('en')).toBe('en');
  });

  it.each([
    'fr',
    'EN',
    'ES',
    ' en',
    'en ',
    'es,en',
    '__proto__',
    'constructor',
    'toString',
  ])('refuses %j, so a typo never silently picks a language', (value) => {
    expect(() => contentLanguage(value)).toThrow(
      new Error(`Unknown CMS_LANGUAGE "${value}": use es or en.`),
    );
  });

  it('reads CMS_LANGUAGE from the environment by default', () => {
    vi.stubEnv('CMS_LANGUAGE', 'en');
    expect(contentLanguage()).toBe('en');
  });

  it('is Spanish by default when CMS_LANGUAGE is unset or empty', () => {
    vi.stubEnv('CMS_LANGUAGE', '');
    expect(contentLanguage()).toBe('es');
  });

  it('stops on a wrong CMS_LANGUAGE read from the environment', () => {
    vi.stubEnv('CMS_LANGUAGE', 'de');
    expect(() => contentLanguage()).toThrow(
      'Unknown CMS_LANGUAGE "de": use es or en.',
    );
  });
});
