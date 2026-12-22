import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The Tienda pages put the inline search bar in the CategoryHeader's search slot, which the header places
 * first in its markup. Each page must give it the id prefix that the other search box does not use. These
 * checks read the sources, since the pages are Astro files.
 */
const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url));

function read(path: string): string {
  return readFileSync(`${SRC_DIR}${path}`, 'utf8');
}

const TIENDA_PAGES = [
  'pages/tienda/index.astro',
  'pages/tienda/[categoria].astro',
];

describe('Tienda pages: the inline search bar', () => {
  it.each(TIENDA_PAGES)(
    '%s places the bar through the CategoryHeader search slot',
    (page) => {
      const source = read(page);
      expect(source).toContain(
        "import SearchBox from '../../components/site/SearchBox.astro';",
      );
      expect(source).toContain(
        '<SearchBox slot="search" mode="inline" idPrefix="shop-search" />',
      );
      const open = source.indexOf('<CategoryHeader');
      const bar = source.indexOf('<SearchBox');
      const close = source.indexOf('</CategoryHeader>');
      expect(open).toBeGreaterThan(-1);
      expect(open).toBeLessThan(bar);
      expect(bar).toBeLessThan(close);
    },
  );

  it.each(TIENDA_PAGES)(
    '%s uses one search box per page with the shop prefix',
    (page) => {
      const source = read(page);
      expect(source.match(/<SearchBox/g)).toHaveLength(1);
      expect(source.match(/idPrefix=/g)).toHaveLength(1);
    },
  );
});
