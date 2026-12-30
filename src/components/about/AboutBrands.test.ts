import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import AboutBrands from './AboutBrands.astro';

async function render(brands: string[]): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(AboutBrands, {
    props: {
      copy: {
        eyebrow: 'Marcas',
        title: 'Marcas de la tienda',
        moreLabel: 'Ver todas',
      },
      brands,
    },
  });
}

/** The href of each chip, in order, with the HTML escapes of an attribute undone. */
function chipHrefs(html: string): string[] {
  return [...html.matchAll(/<a\s[^>]*href="([^"]*)"/g)].map((match) =>
    (match[1] ?? '').replaceAll('&#39;', "'").replaceAll('&amp;', '&'),
  );
}

describe('AboutBrands', () => {
  it('links each brand chip to the search results of that brand', async () => {
    const html = await render(['Herbalmax', "Green's & Natural"]);
    expect(chipHrefs(html)).toEqual([
      '/buscar/?q=Herbalmax',
      "/buscar/?q=Green's%20%26%20Natural",
    ]);
  });

  it('shows the brand name as the text of its link', async () => {
    const html = await render(['Herbalmax']);
    expect(html).toMatch(
      /href="\/buscar\/\?q=Herbalmax"[^>]*>\s*Herbalmax\s*<\/a>/,
    );
  });

  it('has a button for the rest only when there are more brands than a phone shows first', async () => {
    const names = (count: number) =>
      Array.from({ length: count }, (_, index) => `Marca ${index}`);
    expect(await render(names(11))).toContain('data-brands-more');
    expect(await render(names(10))).not.toContain('<button');
  });

  it('has one chip, a link, for each brand and none for the shop', async () => {
    const html = await render(['Herbalmax', 'Only Natural', 'Natural Factors']);
    expect(chipHrefs(html)).toHaveLength(3);
    expect(chipHrefs(html)).not.toContain('/tienda/');
  });

  it('sets no space above or below itself, so removing it leaves the page column gap', async () => {
    const tag = (await render(['Herbalmax'])).match(/<section\b[^>]*>/)?.[0];
    expect(tag).toBeDefined();
    expect(tag).not.toMatch(/\b[pm][tb]-/);
  });
});
