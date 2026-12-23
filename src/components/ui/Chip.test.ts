import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Chip from './Chip.astro';

async function render(props: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Chip, {
    props,
    slots: { default: 'Creatinas' },
  });
}

describe('Chip', () => {
  it('is a link when it has an href, and keeps the attributes it is given', async () => {
    const html = await render({
      href: '/tienda/creatinas/',
      'aria-current': 'page',
      'data-press': 'chip',
    });
    expect(html).toMatch(/^<a href="\/tienda\/creatinas\/"/);
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('data-press="chip"');
    expect(html).toContain('Creatinas');
  });

  it('is a button that submits nothing when it has no href', async () => {
    const html = await render({ 'data-search-term': 'whey', disabled: true });
    expect(html).toMatch(/^<button type="button" data-search-term="whey"/);
    expect(html).toContain('disabled');
  });
});
