import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  fill,
  isRecord,
  isText,
  keepTimeRangeTogether,
  parseEmphasis,
} from './text';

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

  it('fills zero and an empty string as values, not as missing', () => {
    expect(fill('{n} [{a}]', { n: 0, a: '' })).toBe('0 []');
  });

  it('leaves text that is not a whole placeholder unchanged', () => {
    expect(fill('{name', { name: 'x' })).toBe('{name');
    expect(fill('name}', { name: 'x' })).toBe('name}');
    expect(fill('{ name }', { name: 'x' })).toBe('{ name }');
    expect(fill('{na-me}', { 'na-me': 'x' })).toBe('{na-me}');
  });

  it('keeps empty braces as text, even when the values hold an empty key', () => {
    expect(fill('{}', { '': 'x' })).toBe('{}');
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
    ['*a *', [{ text: '*a *', emphasis: false }]],
    ['*abc', [{ text: '*abc', emphasis: false }]],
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

  it('emphasizes a single character and a two-character word between asterisks', () => {
    expect(parseEmphasis('*x*')).toEqual([{ text: 'x', emphasis: true }]);
    expect(parseEmphasis('*ab*')).toEqual([{ text: 'ab', emphasis: true }]);
  });

  it('emphasizes a word inside another word and keeps both sides as text', () => {
    expect(parseEmphasis('x*a*y')).toEqual([
      { text: 'x', emphasis: false },
      { text: 'a', emphasis: true },
      { text: 'y', emphasis: false },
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
    expect(escapeHtml('Café 4 lb · Ñandú ✓')).toBe('Café 4 lb · Ñandú ✓');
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

  it('escapes every special character in one text, each once', () => {
    expect(escapeHtml(`a<b>c&d"e'f`)).toBe('a&lt;b&gt;c&amp;d&quot;e&#39;f');
  });
});

describe('keepTimeRangeTogether', () => {
  it('joins the two ends of a time range with no-break spaces', () => {
    expect(keepTimeRangeTogether('Lunes a viernes, 9:00 a 17:00')).toBe(
      'Lunes a viernes, 9:00\u00a0a\u00a017:00',
    );
  });

  it.each([
    ['9:00 a 17', '9:00 a 17'],
    ['9:00 y 17:00', '9:00 y 17:00'],
    ['9:00a17:00', '9:00a17:00'],
    ['9 a 17', '9 a 17'],
    ['Lunes a viernes', 'Lunes a viernes'],
    ['9:0 a 17:00', '9:0 a 17:00'],
    ['9:00 a 17:0', '9:00 a 17:0'],
    ['9:000 a 17:00', '9:000 a 17:00'],
    ['9:00 A 17:00', '9:00 A 17:00'],
  ])('leaves %j unchanged: it is not a time range', (input, expected) => {
    expect(keepTimeRangeTogether(input)).toBe(expected);
  });

  it('joins a range whose start hour has one digit', () => {
    expect(keepTimeRangeTogether('9:00 a 1:00')).toBe('9:00\u00a0a\u00a01:00');
  });

  it('joins a range with several spaces on each side of the a', () => {
    expect(keepTimeRangeTogether('9:00  a  17:00')).toBe(
      '9:00\u00a0a\u00a017:00',
    );
  });

  it('joins every range in the text', () => {
    expect(keepTimeRangeTogether('8:30 a 12:00 y 14:00 a 18:30')).toBe(
      '8:30\u00a0a\u00a012:00 y 14:00\u00a0a\u00a018:30',
    );
  });
});

describe('isText', () => {
  it('is true for a string only', () => {
    expect(['', 'a'].map(isText)).toEqual([true, true]);
    expect([1, null, undefined, ['a']].map(isText)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});

describe('isRecord', () => {
  it('is true for an object that is not null and not a list', () => {
    expect([{}, { a: 1 }].map(isRecord)).toEqual([true, true]);
    expect([null, [], 'a', 1, undefined].map(isRecord)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});
