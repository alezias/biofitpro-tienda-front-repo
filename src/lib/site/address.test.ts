import { describe, expect, it } from 'vitest';
import { isExternalLink, isSiteAddress } from './address';

describe('isSiteAddress', () => {
  it.each([
    '/',
    '/nosotros/',
    '/tienda/combos/',
    '/#faq-pagos',
    '/contacto/#mapa',
    'https://example.com/a?b=1',
  ])('accepts %s', (href) => {
    expect(isSiteAddress(href)).toBe(true);
  });

  it.each([
    'nosotros/',
    '//example.com/',
    '/nos otros/',
    'http://example.com/',
    'https://',
    'https://exa mple.com',
    'mailto:ventas@example.com',
    'tel:+593',
    '',
  ])('refuses %s', (href) => {
    expect(isSiteAddress(href)).toBe(false);
  });
});

describe('isExternalLink', () => {
  it('is true for a full https address only', () => {
    expect(isExternalLink('https://example.com/')).toBe(true);
    expect(isExternalLink('/nosotros/')).toBe(false);
    expect(isExternalLink('http://example.com/')).toBe(false);
  });
});
