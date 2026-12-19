import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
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
        declarations: 'opacity: 0;',
      },
    ]);
    expect(page.match(/data-results-region/g)).toHaveLength(2);
  });

  it('keeps the live summary exposed to assistive technology while the results are pending', () => {
    const page = read('pages/buscar.astro');
    const window = new Window();
    const { document } = window;
    document.documentElement.setAttribute(
      'data-search-pending',
      '1700000000123',
    );
    document.body.innerHTML = `
      <div data-search-page>
        <section data-results-region>
          <p data-search-summary aria-live="polite">Todos los productos</p>
          <div data-listing><div data-listing-grid></div></div>
        </section>
      </div>`;
    const summary = document.querySelector('[data-search-summary]')!;
    const listing = document.querySelector('[data-listing]')!;
    const hiding = pendingRules(page).filter((rule) =>
      /visibility\s*:\s*hidden|display\s*:\s*none|content-visibility\s*:\s*hidden/.test(
        rule.declarations,
      ),
    );
    expect(hiding.length).toBeGreaterThan(0);
    const hidden = hiding.flatMap((rule) => [
      ...document.querySelectorAll(rule.selector),
    ]);
    expect(hidden).toContain(listing);
    for (const element of hidden) expect(element.contains(summary)).toBe(false);
    expect(summary.closest('[hidden]')).toBeNull();
    expect(page).toMatch(
      /<section data-results-region[^>]*>\s*<p data-search-summary aria-live="polite"/,
    );
    expect(page).toContain('<ProductListing products={products}');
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

  it('announces the count once: the summary line is the live region, the listing count is not', () => {
    const page = read('pages/buscar.astro');
    expect(page).toContain('announceCount={false}');
    expect(page).toContain('<p data-search-summary aria-live="polite"');
    const listing = read('components/shop/ProductListing.astro');
    expect(listing).toContain(
      "aria-live={announceCount ? 'polite' : undefined}",
    );
    expect(listing).toContain('announceCount = true');
  });

  it.each([
    ['pages/buscar.astro', 'data-search-summary'],
    [
      'components/shop/ProductListing.astro',
      'class="break-words text-ink-muted">{emptyText}',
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
