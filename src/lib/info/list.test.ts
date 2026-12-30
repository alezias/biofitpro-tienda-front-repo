import { describe, expect, it } from 'vitest';
import { demoteTopHeadings } from './headings';
import { moreHelp } from './list';

const page = (id: string, order?: number, draft = false) => ({
  id,
  order,
  draft,
});

describe('moreHelp', () => {
  it('lists the other shown pages by order, a page with no number first and ties by name', () => {
    const pages = [
      page('c', 2),
      page('b', 1),
      page('a', 2),
      page('current', 0),
      page('hidden', 0, true),
      page('new'),
    ];
    expect(moreHelp(pages, 'current').map((p) => p.id)).toEqual([
      'new',
      'b',
      'a',
      'c',
    ]);
  });

  it('holds at most five, and none when no other page is shown', () => {
    const pages = [1, 2, 3, 4, 5, 6].map((n) => page(`p${n}`, n));
    expect(moreHelp(pages, 'x').map((p) => p.id)).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
    ]);
    expect(moreHelp([page('a'), page('b', 1, true)], 'a')).toEqual([]);
  });
});

describe('demoteTopHeadings', () => {
  it('turns level 1 headings into level 2 ones and leaves the rest', () => {
    expect(
      demoteTopHeadings('<h1 id="a">A</h1><h2>B</h2><h3>C</h3><p>h1</p>'),
    ).toBe('<h2 id="a">A</h2><h2>B</h2><h3>C</h3><p>h1</p>');
  });
});
