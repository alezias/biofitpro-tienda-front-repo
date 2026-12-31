import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGE, OG_LOCALE } from '../lib/locale';
import { THEME_COLOR } from '../lib/seo/brand';
import { fillStore, getSettings, getStoreValues } from '../lib/settings';
import { THEME_RESTORE_SCRIPT } from '../lib/ui/theme';
import Layout from './Layout.astro';

/** The analytics and site files a test wants the layout to read; undefined reads the real file. */
const analyticsFile = vi.hoisted(() => ({
  data: undefined as object | undefined,
}));
const siteFile = vi.hoisted(() => ({
  data: undefined as object | undefined,
}));
const whatsappFile = vi.hoisted(() => ({
  data: undefined as object | undefined,
}));

// The settings are read from their YAML files, as the build reads them, so the test needs no content store.
vi.mock('astro:content', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  // js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
  // @ts-expect-error -- untyped module
  const { load } = await import('js-yaml');
  const { settingsSchema } = await import('../lib/settings/schema');
  const settings = settingsSchema();
  // Settings are parsed with their schema, as the build parses them, so the defaults of the fields left out come in.
  const settingsFile = (collection: string, path: string) => {
    const data = load(readFileSync(path, 'utf8'));
    return collection === 'settings' ? settings.parse(data) : data;
  };
  return {
    // The footer reads the home page's questions, so the pages collection is read from its folder too.
    getEntry: async (collection: string, id: string) => ({
      id,
      data:
        id === 'analytics' && analyticsFile.data
          ? analyticsFile.data
          : id === 'site' && siteFile.data
            ? siteFile.data
            : id === 'whatsapp' && whatsappFile.data
              ? whatsappFile.data
              : settingsFile(
                  collection,
                  fileURLToPath(
                    new URL(
                      `../content/${collection === 'pages' ? 'pages' : 'settings'}/${id}.yaml`,
                      import.meta.url,
                    ),
                  ),
                ),
    }),
    getCollection: async () => [],
  };
});

const SITE = 'https://tienda.example';

/** The whole page the layout renders, as HTML. */
async function renderPage(
  props: Record<string, string | boolean> = {},
): Promise<string> {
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
async function renderHead(
  props: Record<string, string | boolean> = {},
): Promise<string> {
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
    const alt = fillStore(site.shareImageAlt, await getStoreValues());
    expect(alt).not.toContain('{');
    expect(tagWith(head, 'property="og:image:alt"').get('content')).toBe(alt);
    expect(tagWith(head, 'name="twitter:image"').get('content')).toBe(image);
    expect(tagWith(head, 'name="twitter:image:alt"').get('content')).toBe(alt);
    expect(tagWith(head, 'name="twitter:title"').get('content')).toBe(
      `Página de prueba ${site.titleSeparator} ${site.name}`,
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

describe('Layout search-engine verification', () => {
  afterEach(() => {
    siteFile.data = undefined;
  });

  /** The real site file with the given keys added. */
  async function withSite(extra: object): Promise<void> {
    siteFile.data = { ...(await getSettings('site')), ...extra };
  }

  it('writes neither tag when the site settings have no token, as the shipped file has none', async () => {
    const head = await renderHead();
    expect(head).not.toContain('google-site-verification');
    expect(head).not.toContain('msvalidate.01');
  });

  it('writes each tag with its token when set', async () => {
    await withSite({
      googleSiteVerification: 'g-token_123',
      bingSiteVerification: 'B1NG0ABC',
    });
    const head = await renderHead();
    expect(
      tagWith(head, 'name="google-site-verification"').get('content'),
    ).toBe('g-token_123');
    expect(tagWith(head, 'name="msvalidate.01"').get('content')).toBe(
      'B1NG0ABC',
    );
  });

  it.each([
    ['googleSiteVerification', 'google-site-verification'],
    ['bingSiteVerification', 'msvalidate.01'],
  ])('writes no tag for an empty %s', async (key, name) => {
    await withSite({ [key]: '' });
    expect(await renderHead()).not.toContain(name);
  });

  it('writes one tag when only one token is set', async () => {
    await withSite({ bingSiteVerification: 'B1NG0ABC' });
    const head = await renderHead();
    expect(head).not.toContain('google-site-verification');
    expect(head).toContain('name="msvalidate.01"');
  });
});

describe('Layout store JSON-LD', () => {
  afterEach(() => {
    whatsappFile.data = undefined;
  });

  /** The JSON-LD blocks of the page, parsed. */
  function blocks(html: string): unknown[] {
    return [
      ...html.matchAll(
        /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ].map((m) => JSON.parse(m[1] ?? ''));
  }

  it('writes no JSON-LD on a page that does not ask for it', async () => {
    expect(blocks(await renderPage())).toEqual([]);
  });

  it('writes one Store block from the settings on a page that asks for it', async () => {
    const storePhone = (await getSettings('store')).phone;
    const [store] = blocks(await renderPage({ localBusiness: true })) as Array<
      Record<string, unknown>
    >;
    expect(store).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: 'BioFitPro',
      url: `${SITE}/`,
      telephone: `+${storePhone}`,
      openingHours: 'Mo-Fr 09:00-17:00',
    });
    expect(String(store?.logo)).toMatch(new RegExp(`^${SITE}/.*logo`));
    expect(store?.sameAs).toEqual([
      'https://www.instagram.com/biofitproec/',
      'https://www.tiktok.com/@biofitpro.ec',
    ]);
    expect(blocks(await renderPage({ localBusiness: true }))).toHaveLength(1);
  });

  it('writes the business phone as the telephone even when the WhatsApp settings name another number', async () => {
    whatsappFile.data = {
      ...(await getSettings('whatsapp')),
      phone: '593999999999',
    };
    const html = await renderPage({ localBusiness: true });
    const [store] = blocks(html) as Array<Record<string, unknown>>;
    expect(store?.telephone).toBe(`+${(await getSettings('store')).phone}`);
    // The cart script still gets the WhatsApp number.
    const raw = /data-whatsapp="([^"]*)"/.exec(html)?.[1] ?? '';
    const data = JSON.parse(
      raw.replaceAll('&#34;', '"').replaceAll('&quot;', '"'),
    );
    expect(data.phone).toBe('593999999999');
  });

  it('gives the cart script the store phone when the WhatsApp settings name none', async () => {
    const raw = /data-whatsapp="([^"]*)"/.exec(await renderPage())?.[1] ?? '';
    const data = JSON.parse(
      raw.replaceAll('&#34;', '"').replaceAll('&quot;', '"'),
    );
    expect(data.phone).toBe((await getSettings('store')).phone);
  });
});

describe('Layout locale and shell', () => {
  afterEach(() => {
    siteFile.data = undefined;
  });

  it('writes the site language on the document and the Open Graph locale from the locale source', async () => {
    const html = await renderPage();
    expect(html).toContain(`<html lang="${LANGUAGE}">`);
    expect(html).toContain('<html lang="es">');
    expect(
      tagWith(
        html.slice(html.indexOf('<head>'), html.indexOf('</head>')),
        'property="og:locale"',
      ).get('content'),
    ).toBe(OG_LOCALE);
    expect(html).toContain('<meta property="og:locale" content="es_EC">');
  });

  it('restores the stored theme with the script from the theme module', async () => {
    const html = await renderPage();
    expect(html).toContain(`<script>${THEME_RESTORE_SCRIPT}</script>`);
    expect(html).toContain("localStorage.getItem('biofitpro-theme')");
  });

  it('paints the body with the surface token and carries no provider attribute', async () => {
    const html = await renderPage();
    const body = html.slice(
      html.indexOf('<body'),
      html.indexOf('>', html.indexOf('<body')),
    );
    expect(body).toContain('class="bg-surface font-sans text-ink antialiased"');
    expect(body).not.toContain('data-provider');
    expect(body).toContain('data-checkout="');
  });

  it('gives the cart script the messages with the store name filled in, and follows a rename', async () => {
    const site = await getSettings('site');
    const read = (html: string): { header: string } => {
      const raw = /data-whatsapp="([^"]*)"/.exec(html)?.[1] ?? '';
      return JSON.parse(raw.replaceAll('&#34;', '"').replaceAll('&quot;', '"'));
    };
    expect(read(await renderPage()).header).toBe(
      '¡Hola BioFitPro! Quiero hacer este pedido:',
    );
    siteFile.data = { ...site, name: 'Otra Tienda' };
    expect(read(await renderPage()).header).toBe(
      '¡Hola Otra Tienda! Quiero hacer este pedido:',
    );
  });

  it('keeps a preview build out of search engines, and a production build indexable', async () => {
    const robots = /<meta name="robots" content="noindex"/;
    vi.stubEnv('WORKERS_CI_BRANCH', 'staging');
    expect(await renderPage()).toMatch(robots);
    vi.stubEnv('WORKERS_CI_BRANCH', 'main');
    expect(await renderPage()).not.toMatch(robots);
    vi.unstubAllEnvs();
  });

  it('keeps a page that asks for noindex out of search engines in a production build', async () => {
    vi.unstubAllEnvs();
    expect(await renderPage({ noindex: true })).toMatch(
      /<meta name="robots" content="noindex"/,
    );
  });
});
