import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PhotoStyle } from '../../lib/photo-theme';
import ProductPhoto from './ProductPhoto.astro';

const theme: { style: PhotoStyle; shape: string } = {
  style: 'cutout',
  shape: '1 / 1',
};

vi.mock('../../lib/photo-theme', () => ({ photoTheme: () => theme }));

const IMAGE = { src: '/img/camiseta.jpg', alt: 'Camiseta' };

async function render(props: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(ProductPhoto, { props });
}

afterEach(() => {
  theme.style = 'cutout';
});

describe('ProductPhoto', () => {
  it('draws a cut-out contained on its plinth', async () => {
    const html = await render({ image: IMAGE, place: 'card' });
    expect(html).toContain('src="/img/camiseta.jpg"');
    expect(html).toContain('object-contain');
    expect(html).toContain('bg-plinth-deep');
    expect(html).not.toContain('object-cover');
  });

  it('covers the whole frame in the filling style, with no floor shadow', async () => {
    theme.style = 'fill';
    for (const place of ['card', 'combo', 'page', 'thumb']) {
      const html = await render({ image: IMAGE, place });
      expect(html).toContain('object-cover');
      expect(html).not.toContain('object-contain');
      expect(html).not.toContain('bg-plinth-deep');
    }
  });

  it('loads the product page photo first and names it', async () => {
    const html = await render({ image: IMAGE, place: 'page', zoom: true });
    expect(html).toContain('alt="Camiseta"');
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchpriority="high"');
    expect(html).toContain('data-zoom-photo');
    expect(html).toContain('data-zoom-stage');
  });

  it('shows the neutral drawing for a product with no photo, in both styles', async () => {
    for (const style of ['cutout', 'fill'] as const) {
      theme.style = style;
      const html = await render({ place: 'card' });
      expect(html).toContain('data-no-photo');
      expect(html).not.toContain('<img');
    }
  });
});
