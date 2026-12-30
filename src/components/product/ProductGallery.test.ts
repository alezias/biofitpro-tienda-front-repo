import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { ImageMetadata } from 'astro';
import { describe, expect, it } from 'vitest';
import type { ProductImage } from '../../lib/commerce';
import ProductGallery from './ProductGallery.astro';

function localPhoto(): ImageMetadata {
  return {
    src: '/src/assets/products/whey-fem.webp',
    width: 1082,
    height: 808,
    format: 'webp',
  };
}

async function render(...images: ProductImage[]): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(ProductGallery, {
    props: { images, chooseLabel: 'Ver foto {n} de {total}' },
  });
}

/** The first `<img>` opening tag of the markup. */
function imgTag(html: string): string {
  const tag = /<img\b[^>]*>/.exec(html)?.[0];
  if (!tag) throw new Error('no img tag');
  return tag;
}

/** The value of one attribute of an opening tag, or undefined when the tag does not have it. */
function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

describe('ProductGallery main photo', () => {
  it('loads a local photo first: eager, with high fetch priority', async () => {
    const photo = imgTag(
      await render({
        src: localPhoto().src,
        alt: 'Whey Fem',
        source: localPhoto(),
      }),
    );
    expect(attr(photo, 'loading')).toBe('eager');
    expect(attr(photo, 'fetchpriority')).toBe('high');
    expect(attr(photo, 'alt')).toBe('Whey Fem');
  });

  it('loads a remote-URL photo first too: eager, with high fetch priority', async () => {
    const photo = imgTag(
      await render({
        src: 'https://images.example.com/whey.webp',
        alt: 'Whey',
      }),
    );
    expect(attr(photo, 'src')).toBe('https://images.example.com/whey.webp');
    expect(attr(photo, 'loading')).toBe('eager');
    expect(attr(photo, 'fetchpriority')).toBe('high');
  });

  it('renders no img for a product without a photo (the drawing for no photo)', async () => {
    const html = await render();
    expect(html).not.toMatch(/<img\b/);
    expect(html).toContain('<svg');
  });
});

describe('ProductGallery frame', () => {
  it('on desktop is 560 px tall or the screen less 200 px, whichever is less', async () => {
    const html = await render();
    expect(html).toContain('md:h-[min(560px,calc(100svh-200px))]');
  });
});

describe('ProductGallery with several photos', () => {
  const first = { src: 'https://images.example.com/a.webp', alt: 'Frente' };
  const second = { src: 'https://images.example.com/b.webp', alt: 'Reverso' };

  it('shows them all, only the first loading early, each with a button to choose it', async () => {
    const html = await render(first, second);
    const photos = html.match(/<img\b[^>]*images\.example[^>]*>/g) ?? [];
    const large = photos.filter((tag) => attr(tag, 'alt') !== undefined);
    expect(
      large.map((tag) => [attr(tag, 'alt'), attr(tag, 'loading')]),
    ).toEqual([
      ['Frente', 'eager'],
      ['Reverso', 'lazy'],
    ]);
    expect(attr(large[1] ?? '', 'fetchpriority')).toBeUndefined();
    expect(
      [...html.matchAll(/aria-label="(Ver foto[^"]*)"/g)].map((m) => m[1]),
    ).toEqual(['Ver foto 1 de 2', 'Ver foto 2 de 2']);
    expect(html.match(/data-photo-dot[\s=>]/g)).toHaveLength(2);
  });

  it('draws no row, dots or buttons for one photo', async () => {
    const html = await render(first);
    expect(html).not.toMatch(/data-photo-(row|slide|dot|choose|gallery)/);
    expect(html).toContain('md:sticky md:top-24');
  });
});
