import { describe, expect, it } from 'vitest';
import {
  LANGUAGE,
  MONEY_LOCALE,
  OG_LOCALE,
  REGION,
  TIME_LOCALE,
} from './locale';

describe('locale', () => {
  it('names the language, the region and the money locale', () => {
    expect(LANGUAGE).toBe('es');
    expect(REGION).toBe('EC');
    expect(MONEY_LOCALE).toBe('en-US');
  });

  it('derives each spelling from the language and the region', () => {
    expect(OG_LOCALE).toBe('es_EC');
    expect(TIME_LOCALE).toBe('es-EC');
  });

  it('writes a number the way the money locale does, not the way the site locale does', () => {
    expect(new Intl.NumberFormat(MONEY_LOCALE).format(1234.5)).toBe('1,234.5');
    expect(new Intl.NumberFormat(TIME_LOCALE).format(1234.5)).not.toBe(
      '1,234.5',
    );
  });
});
