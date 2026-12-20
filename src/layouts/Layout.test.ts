import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_COLOR } from '../lib/seo/brand';
import { getSettings } from '../lib/settings';
import Layout from './Layout.astro';

/** The analytics file a test wants the layout to read; undefined reads the real file. */
const analyticsFile = vi.hoisted(() => ({
  data: undefined as object | undefined,
}));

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
      data:
        id === 'analytics' && analyticsFile.data
          ? analyticsFile.data
          : load(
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

/** The whole page the layout renders, as HTML. */
async function renderPage(props: Record<string, string> = {}): Promise<string> {
  const container = await AstroContainer.create({
    astroConfig: { site: SITE },
  });
  return container.renderToString(Layout, {
    props: {
      title: 'Página de prueba',
      description: 'Descripción de prueba',
      ...props,
    },
    slots: { default: '<p>contenido</p>' },
  });
}

/** The head of the page the layout renders, as HTML. */
async function renderHead(props: Record<string, string> = {}): Promise<string> {
  const html = await renderPage(props);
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

  it('sets one toolbar colour, since the theme is chosen on the page and not by the system', async () => {
    const head = await renderHead();
    expect(tagWith(head, `content="${THEME_COLOR.light}"`).get('name')).toBe(
      'theme-color',
    );
    expect(head).not.toContain('prefers-color-scheme');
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

describe('Layout analytics', () => {
  const IDS = {
    kind: 'analytics',
    ga4Id: 'G-ABC123XYZ9',
    metaPixelId: '123456789012345',
    tiktokPixelId: 'ABCDEFGHIJ1234567890',
    consentRequired: false,
  };
  /** The services' hosts and global names: none may be in a page whose layer is off. */
  const TRACES = [
    'data-analytics',
    'googletagmanager',
    'gtag',
    'facebook',
    'fbevents',
    'fbq',
    'analytics.tiktok',
    'ttq',
    'G-ABC123XYZ9',
    '123456789012345',
    'ABCDEFGHIJ1234567890',
  ];

  afterEach(() => {
    vi.unstubAllEnvs();
    analyticsFile.data = undefined;
  });

  it('leaves no trace of the layer in the page when the build has no switch, even with IDs set', async () => {
    analyticsFile.data = IDS;
    const html = await renderPage();
    expect(TRACES.filter((trace) => html.includes(trace))).toEqual([]);
  });

  it.each(['off', '', 'ON', 'true'])(
    'leaves no trace when ANALYTICS is %j',
    async (value) => {
      vi.stubEnv('ANALYTICS', value);
      analyticsFile.data = IDS;
      const html = await renderPage();
      expect(TRACES.filter((trace) => html.includes(trace))).toEqual([]);
    },
  );

  it('leaves no trace when the switch is on and no service has an ID, as the shipped file has none', async () => {
    vi.stubEnv('ANALYTICS', 'on');
    const html = await renderPage();
    expect(TRACES.filter((trace) => html.includes(trace))).toEqual([]);
  });

  it('writes the config into <body> when the switch is on and a service has an ID', async () => {
    vi.stubEnv('ANALYTICS', 'on');
    analyticsFile.data = { ...IDS, metaPixelId: '', consentRequired: true };
    const html = await renderPage();
    const body = html.slice(html.indexOf('<body'));
    const attribute = /data-analytics="([^"]*)"/.exec(body)?.[1] ?? '';
    expect(JSON.parse(attribute.replaceAll('&quot;', '"'))).toEqual({
      ga4Id: 'G-ABC123XYZ9',
      tiktokPixelId: 'ABCDEFGHIJ1234567890',
      consentRequired: true,
    });
  });

  it('adds no tag script to the head: the tags are added by the script, after the page is interactive', async () => {
    vi.stubEnv('ANALYTICS', 'on');
    analyticsFile.data = IDS;
    const head = await renderHead();
    expect(head).not.toContain('googletagmanager');
    expect(head).not.toContain('fbevents');
    expect(head).not.toContain('analytics.tiktok');
  });
});
