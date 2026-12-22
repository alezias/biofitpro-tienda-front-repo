import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { INTENSITY_MOVES } from '../motion/presets';

/**
 * The Tienda pages show everything above the product grid at once: only the grid reveals, so moving
 * between categories does not replay an entrance on the breadcrumb, header, chips and controls. These
 * checks read the sources, since the pages are Astro files.
 */
const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url));

function read(path: string): string {
  return readFileSync(`${SRC_DIR}${path}`, 'utf8');
}

const TIENDA_PAGES = [
  'pages/tienda/index.astro',
  'pages/tienda/[categoria].astro',
  'pages/buscar.astro',
];

describe('Tienda pages: only the grid reveals', () => {
  it.each(TIENDA_PAGES)(
    '%s marks nothing for reveal and uses the quick motion',
    (page) => {
      const source = read(page);
      expect(source).not.toContain('data-reveal');
      expect(source).toContain('<Layout motion="quick"');
    },
  );

  it('the listing marks only its grid, as a cascade, for the reveal', () => {
    const source = read('components/shop/ProductListing.astro');
    expect(source).not.toContain('data-reveal');
    expect(source.match(/data-motion-move=/g)).toHaveLength(1);
    expect(source).toMatch(
      /<div data-listing-grid data-motion-move="cascade" /,
    );
  });

  it('the sort menu is in place in the markup, and the listing has no search field', () => {
    const source = read('components/shop/ProductListing.astro');
    expect(source).toContain('<div data-listing-sort-field>');
    expect(source).not.toMatch(/data-listing-sort-field class="hidden/);
    expect(source).not.toContain('data-listing-search');
  });

  it('a noscript rule hides the sort menu when scripts are off', () => {
    const source = read('components/shop/ProductListing.astro');
    expect(source).toMatch(
      /<noscript>\s*<style is:inline>\s*\[data-listing-sort-field\] \{\s*display: none;\s*\}\s*<\/style>\s*<\/noscript>/,
    );
  });

  it('the quick intensity runs the cascade only, and the layout accepts it', () => {
    expect(INTENSITY_MOVES.quick).toEqual(['cascade']);
    expect(read('layouts/Layout.astro')).toContain(
      "motion?: 'rich' | 'calm' | 'quick';",
    );
  });
});

describe('prefetch', () => {
  it('opts in link by link, so the cart and WhatsApp links are never prefetched', () => {
    const config = readFileSync(
      fileURLToPath(new URL('../../../astro.config.mjs', import.meta.url)),
      'utf8',
    );
    expect(config).toContain('prefetch: { prefetchAll: false }');
  });

  it.each([
    ['components/shop/CategoryChips.astro', 'data-astro-prefetch="hover"'],
    ['components/site/Header.astro', 'data-astro-prefetch="hover"'],
    ['components/site/NavDrawer.astro', 'data-astro-prefetch="viewport"'],
    ['components/ProductCard.astro', 'data-astro-prefetch="hover"'],
  ])('%s marks its internal links with %s', (file, attribute) => {
    expect(read(file)).toContain(attribute);
  });

  it('no component prefetches a WhatsApp or external link', () => {
    for (const file of [
      'components/site/Footer.astro',
      'components/ui/Button.astro',
      'components/site/CartDrawer.astro',
    ])
      expect(read(file)).not.toContain('data-astro-prefetch');
  });
});
