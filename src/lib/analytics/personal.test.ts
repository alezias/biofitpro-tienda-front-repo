import { describe, expect, it } from 'vitest';
import { looksPersonal } from './personal';

describe('looksPersonal', () => {
  it.each([
    'juan@correo.ec',
    'ventas@',
    '+593 98 642 4406',
    '0986424406',
    '098-642-4406',
    '1234567',
    'abc1234567',
    'whey 12 34 56 7',
    '０９８６４２４４０６',
    '٠٩٨٦٤٢٤٤٠٦',
  ])('skips %j, which has an @ or seven or more digits', (text) => {
    expect(looksPersonal(text)).toBe(true);
  });

  it.each([
    '',
    'whey',
    '2',
    'whey 2 kg',
    'creatina 300 g',
    'SKU-AB-12345',
    '123456',
    'abc123456',
    'juan correo.ec',
    'juan at correo punto ec',
  ])('reports %j, which has no @ and fewer than seven digits', (text) => {
    expect(looksPersonal(text)).toBe(false);
  });

  it('counts the seventh digit as personal and the sixth as not', () => {
    expect(looksPersonal('123456')).toBe(false);
    expect(looksPersonal('1234567')).toBe(true);
  });
});
