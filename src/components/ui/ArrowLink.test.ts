import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ArrowLink from './ArrowLink.astro';

async function render(inverse?: boolean): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(ArrowLink, {
    props: { href: '/tienda/', label: 'Ver todos', inverse },
  });
}

describe('ArrowLink', () => {
  it('links its label to the target, with an arrow and the press', async () => {
    const html = await render();
    expect(html).toContain('href="/tienda/"');
    expect(html).toContain('data-press="chip"');
    expect(html).toMatch(/Ver todos\s*<svg/);
    expect(html).toContain('text-primary');
  });

  it('reads in the highlight color on a dark band', async () => {
    const html = await render(true);
    expect(html).toContain('text-highlight');
    expect(html).not.toContain('text-primary');
  });
});
