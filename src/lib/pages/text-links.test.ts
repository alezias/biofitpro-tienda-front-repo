import { describe, expect, it } from 'vitest';
import { linksInHtml, sitePathOf } from './text-links';

describe('linksInHtml', () => {
  it('reads the href of every link once, decoded, however it is quoted', () => {
    const html = [
      '<p><a href="/tienda/">a</a>',
      "<A title='x > y' HREF='/info/envios/'>b</A>",
      '<a class=x href=/nosotros/?a=1>c</a>',
      '<a href="/buscar/?q=a&amp;b=&#x26;&#38;">d</a>',
      '<a href="/tienda/">again</a></p>',
    ].join('\n');
    expect(linksInHtml(html)).toEqual([
      '/tienda/',
      '/info/envios/',
      '/nosotros/?a=1',
      '/buscar/?q=a&b=&&',
    ]);
  });

  it('leaves out comments, code shown as text, other tags and a link with no address', () => {
    const html =
      '<!-- <a href="/a/">x</a> --><code>&lt;a href="/b/"&gt;</code><area href="/c/"><abbr href="/d/"></abbr><a name="e" data-href="/e/">e</a>';
    expect(linksInHtml(html)).toEqual([]);
  });
});

describe('sitePathOf', () => {
  it.each([
    ['/tienda/?q=1#x', '/tienda/'],
    ['/tienda', '/tienda'],
    ['otra/', '/info/envios/otra/'],
    ['../cambios/', '/info/cambios/'],
    [' /producto/café/ ', '/producto/caf%C3%A9/'],
  ])('reads %s as a path of the site', (href, path) => {
    expect(sitePathOf(href, '/info/envios/')).toBe(path);
  });

  it.each([
    '',
    '#pagos',
    'https://example.com/tienda/',
    'mailto:a@example.com',
    'tel:+593900000000',
    '//example.com/x',
  ])('does not check %s', (href) => {
    expect(sitePathOf(href, '/info/envios/')).toBeUndefined();
  });
});
