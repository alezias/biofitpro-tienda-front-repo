import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkDemoSite,
  type DemoSite,
  holdsPhone,
  readDemoSite,
} from './demo-checks.ts';

const STORE_PHONE = '593900000001';
const PAGE = [
  '<meta name="robots" content="noindex" />',
  '<body data-whatsapp="{&quot;phone&quot;:&quot;593986424406&quot;}">',
  '<a href="https://wa.me/593986424406?text=Hola">Pedir</a>',
  "<script>localStorage.getItem('biofitpro-theme')</script>",
].join('');

/** A demo that passes, with `files` put over it. */
function makeSite(
  files: Record<string, string> = {},
  storePublic: Record<string, string> = {},
): DemoSite {
  const map = (entries: Record<string, string>) =>
    new Map(
      Object.entries(entries).map(([path, text]) => [path, Buffer.from(text)]),
    );
  return {
    built: map({
      'index.html': PAGE,
      'robots.txt': 'User-agent: *\nDisallow: /\n',
      '_astro/a.css': '.bg-surface{a:b}.text-ink{a:b}',
      'favicon.svg': 'demo icon',
      ...files,
    }),
    storePublic: map({ 'favicon.svg': 'store icon', ...storePublic }),
    storePhones: [STORE_PHONE],
    storeLine: 'bebidas de muestra',
    storeOrderPrefix: 'ZZ',
  };
}

describe('checkDemoSite', () => {
  it("takes the test number of the demo's settings as the one its links open", () => {
    const own = PAGE.replaceAll('593986424406', '593977777777');
    const site = makeSite({ 'index.html': own });
    expect(checkDemoSite({ ...site, testPhone: '593977777777' })).toEqual([]);
    expect(checkDemoSite(site)).toEqual([
      'index.html orders from a number that is not the test number.',
    ]);
  });

  it('passes a closed demo with its own content', () => {
    expect(checkDemoSite(makeSite())).toEqual([]);
  });

  it.each([
    [
      'a page that may be indexed',
      { 'a.html': '<p>x</p>' },
      'a.html may be indexed.',
    ],
    [
      'open robots.txt',
      { 'robots.txt': 'User-agent: *\nAllow: /\n' },
      'robots.txt does not close the whole site.',
    ],
    [
      'analytics',
      { 'a.html': `${PAGE}<body data-analytics="{}">` },
      'a.html has analytics on.',
    ],
    [
      'the store name in a manifest',
      { 'site.webmanifest': '{"name":"BioFitPro EC"}' },
      'site.webmanifest names the store (BioFitPro).',
    ],
    [
      'a store profile',
      { 'search-index.json': '["@biofitproec"]' },
      'search-index.json names the store (BioFitPro).',
    ],
    [
      'the store number, spaced',
      { 'a.json': '+593 90 000 0001' },
      "a.json holds the store's number.",
    ],
    [
      'an order link to another number',
      { 'a.html': `${PAGE}<a href="https://wa.me/593900000000">x</a>` },
      'a.html orders from a number that is not the test number.',
    ],
    [
      'cart data with another number',
      { 'a.html': `${PAGE}<i data-x='{"phone":"593900000000"}'>` },
      'a.html orders from a number that is not the test number.',
    ],
    [
      "the store's line of business",
      { 'site.webmanifest': '{"description":"Tienda: bebidas de muestra."}' },
      'site.webmanifest says what the store sells.',
    ],
    [
      "the store's order letters",
      {
        'a.html': `${PAGE}<i data-x="{&quot;orderPrefix&quot;:&quot;ZZ&quot;}">`,
      },
      "a.html names orders with the store's letters.",
    ],
  ])('reports %s', (_case, files, problem) => {
    expect(checkDemoSite(makeSite(files))).toEqual([problem]);
  });

  it("reports the store's own public file, but not the fonts and headers it shares", () => {
    const shared = { 'fonts/a.woff2': 'font', _headers: 'headers' };
    const own = { ...shared, 'favicon.svg': 'store icon' };
    expect(checkDemoSite(makeSite(own, shared))).toEqual([
      "favicon.svg is the store's own file: add demo/public/favicon.svg.",
    ]);
  });

  it('reports pages with no utilities', () => {
    expect(checkDemoSite(makeSite({ '_astro/a.css': 'body{a:b}' }))).toEqual([
      'The pages have no styles: Tailwind did not read the sources.',
    ]);
  });

  it('reports an empty build', () => {
    expect(
      checkDemoSite({
        built: new Map(),
        storePublic: new Map(),
        storePhones: [],
      }),
    ).toEqual([
      'No page was built.',
      "The store's number was not found in its settings.",
      'robots.txt does not close the whole site.',
      'No page has a WhatsApp number.',
      'The pages have no styles: Tailwind did not read the sources.',
    ]);
  });
});

describe('holdsPhone', () => {
  it.each([
    'tel:+593900000001',
    '593 90 000 0001',
    '090 000 0001',
    '0900000001',
  ])('finds the number in %s', (text) => {
    expect(holdsPhone(text, STORE_PHONE)).toBe(true);
  });

  it.each(['593900000002', '90000001', '593986424406'])(
    'does not find it in %s',
    (text) => {
      expect(holdsPhone(text, STORE_PHONE)).toBe(false);
    },
  );
});

describe('readDemoSite', () => {
  it("reads the built files, the store's public files and its numbers", () => {
    const root = mkdtempSync(join(tmpdir(), 'demo-read-'));
    const write = (path: string, text: string) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    write('out/_astro/a.css', 'css');
    write('public/icon.png', 'icon');
    write(
      'src/content/settings/store.yaml',
      `phone: "${STORE_PHONE}"\nbusinessLine: "bebidas de muestra"\norderPrefix: "ZZ"\n`,
    );
    write('src/content/settings/whatsapp.yaml', 'phone: ""\n');
    write(
      'demo/src/content/settings/whatsapp.yaml',
      'phone: ""\ntestPhone: "593977777777"\n',
    );
    try {
      const site = readDemoSite(root, join(root, 'out'));
      expect([...site.built.keys()]).toEqual(['_astro/a.css']);
      expect([...site.storePublic.keys()]).toEqual(['icon.png']);
      expect(site.storePhones).toEqual([STORE_PHONE]);
      expect(site.storeLine).toBe('bebidas de muestra');
      expect(site.storeOrderPrefix).toBe('ZZ');
      expect(site.testPhone).toBe('593977777777');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
