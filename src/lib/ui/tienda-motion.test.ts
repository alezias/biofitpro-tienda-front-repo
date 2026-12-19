import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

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

  it('the listing marks only its grid for reveal', () => {
    const source = read('components/shop/ProductListing.astro');
    expect(source.match(/data-reveal/g)).toHaveLength(1);
    expect(source).toMatch(/<div data-listing-grid data-reveal /);
  });

  it('the sort menu is in place in the markup and the search field holds its space', () => {
    const source = read('components/shop/ProductListing.astro');
    expect(source).toContain('<div data-listing-sort-field>');
    expect(source).toContain(
      '<div data-listing-search-field class="invisible w-full sm:w-auto">',
    );
    expect(source).not.toMatch(
      /data-listing-(?:sort|search)-field class="hidden/,
    );
  });

  it('a noscript rule hides both controls when scripts are off', () => {
    const source = read('components/shop/ProductListing.astro');
    expect(source).toMatch(
      /<noscript>\s*<style is:inline>\s*\[data-listing-sort-field\],\s*\[data-listing-search-field\] \{\s*display: none;\s*\}\s*<\/style>\s*<\/noscript>/,
    );
  });

  it('the quick motion is a 250 ms fade with no movement, and the layout accepts it', () => {
    const css = read('styles/global.css');
    expect(css).toMatch(
      /\[data-motion="quick"\] \{\s*--reveal-distance: 0px;\s*--reveal-duration: 250ms;\s*\}/,
    );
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
