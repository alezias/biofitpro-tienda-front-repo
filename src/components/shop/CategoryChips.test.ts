import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import type { Collection } from '../../lib/commerce';
import CategoryChips from './CategoryChips.astro';

const CATEGORIES = [
  { id: 'proteinas', handle: 'proteinas', title: 'Proteínas', description: '' },
  { id: 'creatinas', handle: 'creatinas', title: 'Creatinas', description: '' },
] as Collection[];

const LABELS = { all: 'Todos', combos: 'Combos', ariaLabel: 'Categorías' };

async function render(props: Record<string, unknown> = {}): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(CategoryChips, {
    props: { categories: CATEGORIES, labels: LABELS, ...props },
  });
}

describe('CategoryChips', () => {
  it('shows the shop chips before the categories when shopChips is not given', async () => {
    const html = await render();
    expect(html).toContain('href="/tienda/"');
    expect(html).toContain('href="/tienda/combos/"');
    expect(html.indexOf('Todos')).toBeLessThan(html.indexOf('Proteínas'));
  });

  it('leaves the combos chip out when the catalog has no combo', async () => {
    const html = await render({ withCombos: false });
    expect(html).toContain('href="/tienda/"');
    expect(html).not.toContain('href="/tienda/combos/"');
    expect(html).not.toContain('Combos');
    expect(html.indexOf('Todos')).toBeLessThan(html.indexOf('Proteínas'));
  });

  it('shows only the category chips, each to its category, when shopChips is off', async () => {
    const html = await render({ shopChips: false });
    expect(html.match(/<a\s/g)).toHaveLength(2);
    expect(html).toContain('href="/tienda/proteinas/"');
    expect(html).toContain('href="/tienda/creatinas/"');
    expect(html).not.toContain('Todos');
    expect(html).not.toContain('Combos');
  });

  it('marks the active category and shows the count of its list', async () => {
    const html = await render({
      active: { kind: 'category', handle: 'creatinas' },
      count: 7,
    });
    expect(html).toMatch(
      /href="\/tienda\/creatinas\/"[^>]*aria-current="page"[^>]*>Creatinas<span[^>]*>7<\/span>/,
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('marks no chip when no list is active, as on the 404 page', async () => {
    const html = await render({ shopChips: false });
    expect(html).not.toContain('aria-current');
  });
});
