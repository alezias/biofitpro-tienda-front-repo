import { describe, expect, it } from 'vitest';
import { addScript, pageUrl } from './adapter';
import { fakePage } from './test/fake-page';

describe('addScript', () => {
  it('adds one async script with the given address to the head', () => {
    const added: { async: boolean; src: string }[] = [];
    const doc = {
      createElement: (tag: string) => {
        expect(tag).toBe('script');
        return { async: false, src: '' };
      },
      head: {
        appendChild: (script: { async: boolean; src: string }) => {
          added.push({ ...script });
        },
      },
    } as unknown as Document;
    addScript(doc, 'https://tags.example/x.js?id=1');
    expect(added).toEqual([
      { async: true, src: 'https://tags.example/x.js?id=1' },
    ]);
  });
});

describe('pageUrl', () => {
  it('is the origin and the path, without a query string or a hash', () => {
    const { win } = fakePage('/buscar/');
    (win.location as unknown as { search: string; hash: string }).search =
      '?q=proteina';
    (win.location as unknown as { search: string; hash: string }).hash = '#x';
    expect(pageUrl(win)).toBe('https://tienda.example/buscar/');
  });
});
