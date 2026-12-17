import { describe, expect, it } from 'vitest';
import { escapeHtml, fill, parseEmphasis } from './text';

describe('fill', () => {
  it('replaces each {name} placeholder with its value', () => {
    expect(fill('Add {title} x{n}', { title: 'Tee', n: 2 })).toBe('Add Tee x2');
  });

  it('keeps a placeholder that has no value', () => {
    expect(fill('Hello {name}', {})).toBe('Hello {name}');
  });

  it('keeps a placeholder named like an Object.prototype member', () => {
    expect(fill('Hi {constructor} {toString} {__proto__}', {})).toBe(
      'Hi {constructor} {toString} {__proto__}',
    );
  });

  it('fills a placeholder whose name the values object owns', () => {
    expect(fill('{constructor}', { constructor: 'own' })).toBe('own');
  });
});

describe('parseEmphasis', () => {
  it('splits a heading at one emphasized word', () => {
    expect(parseEmphasis('Encuentra lo que *buscas*')).toEqual([
      { text: 'Encuentra lo que ', emphasis: false },
      { text: 'buscas', emphasis: true },
    ]);
  });

  it('keeps every emphasized phrase and the text between them', () => {
    expect(parseEmphasis('*Uno* y *dos tres*')).toEqual([
      { text: 'Uno', emphasis: true },
      { text: ' y ', emphasis: false },
      { text: 'dos tres', emphasis: true },
    ]);
  });

  it('returns one plain part when there is no marking', () => {
    expect(parseEmphasis('Sin marcas')).toEqual([
      { text: 'Sin marcas', emphasis: false },
    ]);
  });

  it('returns no parts for an empty heading', () => {
    expect(parseEmphasis('')).toEqual([]);
  });

  it.each([
    ['a * b', [{ text: 'a * b', emphasis: false }]],
    ['* a *', [{ text: '* a *', emphasis: false }]],
    ['a*b', [{ text: 'a*b', emphasis: false }]],
    ['**', [{ text: '**', emphasis: false }]],
    ['*', [{ text: '*', emphasis: false }]],
  ])('keeps near misses plain: %s', (source, expected) => {
    expect(parseEmphasis(source)).toEqual(expected);
  });

  it('emphasizes the inner pair of a doubled asterisk and keeps the outer pair as text', () => {
    expect(parseEmphasis('**a**')).toEqual([
      { text: '*', emphasis: false },
      { text: 'a', emphasis: true },
      { text: '*', emphasis: false },
    ]);
  });

  it('treats markup as text, not as elements', () => {
    expect(parseEmphasis('<em>hola</em>')).toEqual([
      { text: '<em>hola</em>', emphasis: false },
    ]);
  });
});

describe('escapeHtml', () => {
  it.each([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&#39;'],
  ])('escapes %j', (ch, escaped) => {
    expect(escapeHtml(ch)).toBe(escaped);
  });

  it('leaves text without those characters unchanged', () => {
    expect(escapeHtml('Mönverd 4 lb · Ñandú ✓')).toBe('Mönverd 4 lb · Ñandú ✓');
  });

  it('escapes a value that would close the attribute or open a tag', () => {
    expect(escapeHtml('"><img src=x onerror=alert(1)>')).toBe(
      '&quot;&gt;&lt;img src=x onerror=alert(1)&gt;',
    );
  });

  it('escapes each ampersand once, so an entity is not read twice', () => {
    expect(escapeHtml('&amp;')).toBe('&amp;amp;');
  });

  it('keeps prototype names as plain text', () => {
    expect(escapeHtml('__proto__ constructor toString')).toBe(
      '__proto__ constructor toString',
    );
  });
});
