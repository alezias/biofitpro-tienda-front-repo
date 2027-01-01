import { describe, expect, it } from 'vitest';
import {
  CURRENCY,
  CURRENCY_SIGN,
  LANGUAGE,
  MONEY_LOCALE,
  OG_LOCALE,
  PHONE_CODE,
  PHONE_LOCAL_DIGITS,
  PHONE_TRUNK,
  REGION,
  TIME_LOCALE,
} from './locale';

describe('locale', () => {
  it('names the language, the region and the money locale', () => {
    expect(LANGUAGE).toBe('es');
    expect(REGION).toBe('EC');
    expect(MONEY_LOCALE).toBe('en-US');
  });

  it('names the currency, its sign and the phone format of the market', () => {
    expect(CURRENCY).toBe('USD');
    expect(CURRENCY_SIGN).toBe('$');
    expect(PHONE_CODE).toBe('593');
    expect(PHONE_LOCAL_DIGITS).toBe(9);
    expect(PHONE_TRUNK).toBe('0');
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
