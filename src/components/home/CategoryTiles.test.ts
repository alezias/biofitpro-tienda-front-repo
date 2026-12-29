import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import type { CategoryTile } from '../../lib/home/catalog';
import CategoryTiles from './CategoryTiles.astro';

vi.mock('../../lib/settings', () => ({
  getSettings: async () => ({
    counts: {
      product: { one: '{n} producto', many: '{n} productos' },
    },
  }),
}));

const COPY = {
  anchor: 'categorias',
  eyebrow: 'Categorías',
  title: 'Encuentra *lo* que buscas',
  link: { label: 'Ver toda la tienda', href: '/tienda/' },
};

function makeTiles(count: number): CategoryTile[] {
  return Array.from({ length: count }, (_, index) => ({
    handle: `categoria-${index + 1}`,
    title: `Categoría ${index + 1}`,
    count: 2,
    accent: 'default' as const,
    icon: 'leaf' as const,
    href: `/tienda/categoria-${index + 1}/`,
  }));
}

async function render(count: number): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(CategoryTiles, {
    props: { copy: COPY, tiles: makeTiles(count) },
  });
}

describe('CategoryTiles', () => {
  it('lays two tiles out in one row on a computer and two on the phone', async () => {
    const html = await render(2);
    expect(html).toContain(
      'class="mt-8 grid grid-cols-2 gap-3 md:grid-cols-2"',
    );
    expect(html).not.toContain('last:col-span-2');
  });

  it('lays three tiles out in one row on a computer, and the third takes the full row on the phone', async () => {
    const html = await render(3);
    expect(html).toContain(
      'class="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3"',
    );
    expect(
      html.match(/<li class="last:col-span-2 md:last:col-auto">/g),
    ).toHaveLength(3);
  });

  it('keeps four to a row on a computer for four or more tiles, with no lone tile', async () => {
    const html = await render(4);
    expect(html).toContain(
      'class="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4"',
    );
    expect(html).not.toContain('last:col-span-2');
  });
});
