import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import { THEME_COLOR } from '../lib/seo/brand';
import { getSettings } from '../lib/settings';
import Layout from './Layout.astro';

// The settings are read from their YAML files, as the build reads them, so the test needs no content store.
vi.mock('astro:content', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  // js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
  // @ts-expect-error -- untyped module
  const { load } = await import('js-yaml');
  return {
    getEntry: async (_collection: string, id: string) => ({
      id,
      data: load(
        readFileSync(
          fileURLToPath(
            new URL(`../content/settings/${id}.yaml`, import.meta.url),
          ),
          'utf8',
        ),
      ),
    }),
    getCollection: async () => [],
  };
});

const SITE = 'https://tienda.example';

/** The head of the page the layout renders, as HTML. */
async function renderHead(props: Record<string, string> = {}): Promise<string> {
  const container = await AstroContainer.create({
    astroConfig: { site: SITE },
  });
  const html = await container.renderToString(Layout, {
    props: {
      title: 'Página de prueba',
      description: 'Descripción de prueba',
      ...props,
    },
    slots: { default: '<p>contenido</p>' },
  });
  return html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
}

/** The attributes of the first tag whose attributes include `marker`, read as a map. */
function tagWith(head: string, marker: string): Map<string, string> {
  const tag = [...head.matchAll(/<(link|meta)\b[^>]*>/g)]
    .map((m) => m[0])
    .find((t) => t.includes(marker));
  const attrs = new Map<string, string>();
  for (const [, name, value] of tag?.matchAll(/([\w:-]+)="([^"]*)"/g) ?? [])
    attrs.set(name, value);
  return attrs;
}

describe('Layout head', () => {
  it('links the favicons, the apple touch icon and the web manifest', async () => {
    const head = await renderHead();
    expect(tagWith(head, 'href="/favicon.ico"')).toEqual(
      new Map([
        ['rel', 'icon'],
        ['href', '/favicon.ico'],
        ['sizes', '32x32'],
      ]),
    );
    expect(tagWith(head, 'href="/favicon.svg"').get('type')).toBe(
      'image/svg+xml',
    );
    expect(tagWith(head, 'href="/apple-touch-icon.png"').get('rel')).toBe(
      'apple-touch-icon',
    );
    expect(tagWith(head, 'href="/site.webmanifest"').get('rel')).toBe(
      'manifest',
    );
  });

  it('sets the toolbar colour for the light and the dark theme', async () => {
    const head = await renderHead();
    expect(tagWith(head, `content="${THEME_COLOR.light}"`).get('media')).toBe(
      '(prefers-color-scheme: light)',
    );
    expect(tagWith(head, `content="${THEME_COLOR.dark}"`).get('media')).toBe(
      '(prefers-color-scheme: dark)',
    );
  });

  it('gives the default share image its size, alt text and Twitter tags', async () => {
    const head = await renderHead();
    const site = await getSettings('site');
    const image = tagWith(head, 'property="og:image"').get('content') ?? '';
    expect(image.startsWith(SITE)).toBe(true);
    expect(image).toContain('share-image');
    expect(tagWith(head, 'property="og:image:width"').get('content')).toBe(
      '1200',
    );
    expect(tagWith(head, 'property="og:image:height"').get('content')).toBe(
      '630',
    );
    expect(tagWith(head, 'property="og:image:alt"').get('content')).toBe(
      site.shareImageAlt,
    );
    expect(tagWith(head, 'name="twitter:image"').get('content')).toBe(image);
    expect(tagWith(head, 'name="twitter:image:alt"').get('content')).toBe(
      site.shareImageAlt,
    );
    expect(tagWith(head, 'name="twitter:title"').get('content')).toBe(
      'Página de prueba',
    );
    expect(tagWith(head, 'name="twitter:description"').get('content')).toBe(
      'Descripción de prueba',
    );
  });

  it('uses the page image with its own alt text, and no default size', async () => {
    const head = await renderHead({
      ogImage: '/imagenes/producto.jpg',
      ogImageAlt: 'Proteína de vainilla',
    });
    expect(tagWith(head, 'property="og:image"').get('content')).toBe(
      `${SITE}/imagenes/producto.jpg`,
    );
    expect(tagWith(head, 'name="twitter:image"').get('content')).toBe(
      `${SITE}/imagenes/producto.jpg`,
    );
    expect(tagWith(head, 'property="og:image:alt"').get('content')).toBe(
      'Proteína de vainilla',
    );
    expect(head).not.toContain('og:image:width');
    expect(head).not.toContain('og:image:height');
  });
});
