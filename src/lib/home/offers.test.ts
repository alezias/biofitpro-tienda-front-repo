import { describe, expect, it } from 'vitest';
import { whatsappTextUrl } from '../checkout/whatsapp';
import { offersPhone, offersUrl } from './offers';

const STORE = '593986424406';
const TEMPLATE =
  '¡Hola BioFitPro! Quiero recibir ofertas y combos en este número: {phone}';

describe('offersPhone', () => {
  it.each([
    ['0991234567', '0991234567'],
    ['+593 99 123 4567', '593991234567'],
    ['(099) 123-4567', '0991234567'],
    ['  12345678  ', '12345678'],
  ])('reads %j as the digits %j', (typed, digits) => {
    expect(offersPhone(typed)).toBe(digits);
  });

  it.each([
    ['1234567', 'seven digits'],
    ['1234567890123456', 'sixteen digits'],
    ['', 'empty'],
    ['   ', 'only spaces'],
    ['0991234567a', 'a letter'],
    ['099-123-456#', 'a hash sign'],
    ['09 99 + 12345', 'a plus sign that is not first'],
  ])('refuses %j (%s)', (typed) => {
    expect(offersPhone(typed)).toBeUndefined();
  });

  it('accepts exactly 8 and exactly 15 digits', () => {
    expect(offersPhone('12345678')).toBe('12345678');
    expect(offersPhone('123456789012345')).toBe('123456789012345');
  });
});

describe('offersUrl', () => {
  it('puts the typed number into the offers message and sends it to the store', () => {
    const text =
      '¡Hola BioFitPro! Quiero recibir ofertas y combos en este número: 0991234567';
    expect(offersUrl(STORE, TEMPLATE, '099 123 4567')).toBe(
      whatsappTextUrl(STORE, text),
    );
    expect(offersUrl(STORE, TEMPLATE, '099 123 4567')).toBe(
      `https://wa.me/593986424406?text=${encodeURIComponent(text)}`,
    );
  });

  it('is undefined when the typed number is not valid', () => {
    expect(offersUrl(STORE, TEMPLATE, '12')).toBeUndefined();
  });
});
