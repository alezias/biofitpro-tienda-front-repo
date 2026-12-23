import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { routes } from '../routes';

/**
 * The search results page is not a page to index: the query changes its content, so every address is a
 * copy of the same page. These checks read the sources, since the pages are Astro files.
 */
const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url));

function read(path: string): string {
  return readFileSync(`${SRC_DIR}${path}`, 'utf8');
}

/** The rules of the page's style block that apply while the results are pending. */
function pendingRules(
  page: string,
): { selector: string; declarations: string }[] {
  const style = /<style is:global>([\s\S]*?)<\/style>/.exec(page)?.[1] ?? '';
  const withoutComments = style.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((match) => ({
      selector: (match[1] ?? '').trim(),
      declarations: (match[2] ?? '').trim().replace(/\s+/g, ' '),
    }))
    .filter((rule) => rule.selector.includes('data-search-pending'));
}

describe('the search page markup', () => {
  it('is the page at /buscar/, in the folder of the pages', () => {
    expect(routes.search()).toBe('/buscar/');
    expect(read('pages/buscar.astro')).toContain('<Layout');
  });

  it('asks search engines not to index it', () => {
    expect(read('pages/buscar.astro')).toMatch(/<Layout[^>]*\snoindex[\s>]/);
    expect(read('layouts/Layout.astro')).toContain(
      '{noindex && <meta name="robots" content="noindex" />}',
    );
  });

  it('does not ask for it on the other pages', () => {
    for (const page of [
      'pages/index.astro',
      'pages/nosotros.astro',
      'pages/contacto.astro',
      'pages/tienda/index.astro',
      'pages/tienda/[categoria].astro',
      'pages/producto/[handle].astro',
    ]) {
      expect(read(page)).not.toContain('noindex');
    }
  });

  it('has the address of the page alone, with no query, as its canonical', () => {
    const layout = read('layouts/Layout.astro');
    expect(layout).toContain(
      'const canonical = new URL(Astro.url.pathname, Astro.site).href;',
    );
    expect(layout).toContain('<link rel="canonical" href={canonical} />');
    expect(read('pages/buscar.astro')).not.toContain('canonical');
  });

  it('sets the pending mark in the head, and hides only the listing under it, not the region', () => {
    const page = read('pages/buscar.astro');
    expect(page).toContain(
      '<script slot="head" is:inline set:html={SEARCH_PENDING_SCRIPT}></script>',
    );
    expect(pendingRules(page)).toEqual([
      {
        selector:
          'html[data-search-pending] [data-results-region] [data-listing]',
        declarations: 'visibility: hidden;',
      },
      {
        selector: 'html[data-search-pending] [data-search-summary]',
        declarations: 'opacity: 0; visibility: visible;',
      },
    ]);
    expect(page.match(/data-results-region/g)).toHaveLength(2);
  });

  it('keeps the live summary exposed to assistive technology while the results are pending', () => {
    const page = read('pages/buscar.astro');
    const rules = pendingRules(page);
    const hiding = rules.filter((rule) =>
      /visibility\s*:\s*hidden/.test(rule.declarations),
    );
    expect(hiding.map((rule) => rule.selector)).toEqual([
      'html[data-search-pending] [data-results-region] [data-listing]',
    ]);
    const showing = rules.filter((rule) =>
      /visibility\s*:\s*visible/.test(rule.declarations),
    );
    expect(showing.map((rule) => rule.selector)).toEqual([
      'html[data-search-pending] [data-search-summary]',
    ]);
    expect(page).toMatch(
      /<ProductListing[^>]*>\s*<p slot="summary" data-search-summary aria-live="polite"/,
    );
  });

  it('puts the inline search bar and the full listing on the page', () => {
    const page = read('pages/buscar.astro');
    expect(page).toContain(
      '<SearchBox mode="inline" idPrefix="results-search" />',
    );
    expect(page).toContain('<ProductListing products={products}');
    expect(page).toContain('commerce.listProducts()');
  });

  it('takes its copy from the page file, with no text of its own', () => {
    const page = read('pages/buscar.astro');
    expect(page).toContain("getPage('search')");
    expect(page).not.toMatch(/>\s*[A-ZÁÉÍÓÚ][a-záéíóúñ ]+\s*</);
  });

  it('shows the count once, in the summary line that is the live region, with no count line of the listing', () => {
    const page = read('pages/buscar.astro');
    expect(page).toContain('showCount={false}');
    expect(page).toContain(
      '<p slot="summary" data-search-summary aria-live="polite"',
    );
    expect(page.match(/aria-live/g)).toHaveLength(1);
    const listing = read('components/shop/ProductListing.astro');
    expect(listing).toContain('showCount = true');
    expect(listing).toContain('showCount && (');
    expect(listing).not.toContain('announceCount');
  });

  it('puts the summary line in the sort row, before the sort menu, and the empty state in its own slot', () => {
    const listing = read('components/shop/ProductListing.astro');
    expect(listing).toMatch(
      /<div class:list=\{\['flex grow flex-wrap items-center gap-x-4 gap-y-2',[^}]*\}>\s*<slot name="summary" \/>[\s\S]*<\/div>\s*<div data-listing-sort-field /,
    );
    expect(listing).toContain('<slot name="empty">');
    const page = read('pages/buscar.astro');
    expect(page).toContain('<div slot="empty">');
    expect(page).toContain('data-search-empty-link href={routes.shop()}');
    expect(page).toContain('<SearchIdle terms="links" />');
  });

  it.each([
    ['pages/buscar.astro', 'data-search-summary'],
    [
      'components/shop/ProductListing.astro',
      'class="break-words text-center text-ink-muted">{emptyText}',
    ],
    [
      'components/site/SearchBody.astro',
      'data-search-empty hidden class="break-words',
    ],
  ])(
    '%s breaks a long unbroken search text instead of widening the page',
    (file, anchor) => {
      const source = read(file);
      const at = source.indexOf(anchor);
      expect(at).toBeGreaterThan(-1);
      expect(source.slice(at, at + 160)).toContain('break-words');
    },
  );
});
