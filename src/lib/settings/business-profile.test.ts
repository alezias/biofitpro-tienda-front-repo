import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { formatPhoneDisplay, whatsappPhone } from '../checkout/whatsapp';

/**
 * The business profile lives in the settings files only. These tests read its values from the YAML and
 * fail when a source file types one of them out, so a change of phone, address, hours or links is one
 * edit in one file. Failure messages name the file and the kind of value, never the value.
 */

/** The only phone number the repository may hold: the demo number. */
const TEST_NUMBER = '593986424406';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** The folders whose text files are scanned, and the extensions that count as text. */
const SCANNED_DIRS = ['src', 'public'];
const SCANNED_EXTENSIONS = new Set([
  '.ts',
  '.astro',
  '.mjs',
  '.json',
  '.webmanifest',
  '.txt',
  '.svg',
]);

/** Values shorter than this are common words or fragments, so they are not guarded. */
const MIN_LENGTH = 6;

interface Guarded {
  /** What the value is, as the failure message names it. */
  readonly label: string;
  readonly text: string;
}

interface ScannedFile {
  /** The path from the repository root, with forward slashes. */
  readonly path: string;
  readonly text: string;
}

/** The files whose text may hold a business value: not the content, the tests or their fixtures. */
function isScanned(path: string): boolean {
  return (
    SCANNED_EXTENSIONS.has(extname(path)) &&
    !path.startsWith('src/content/') &&
    !path.startsWith('test/') &&
    !path.endsWith('.test.ts') &&
    !path.includes('/test/fixtures/')
  );
}

/** The three ways a phone is written: digits, as the site shows it, and with a plus sign. */
function phoneForms(label: string, phone: string): Guarded[] {
  const digits = whatsappPhone(phone);
  return [
    { label: `${label} (digits)`, text: digits },
    { label: `${label} (as displayed)`, text: formatPhoneDisplay(digits) },
    { label: `${label} (with plus sign)`, text: `+${digits}` },
  ];
}

/** The settings file as this test reads it: the contact details a store may leave out are optional. */
interface StoreFile {
  phone: string;
  address?: string;
  hours?: string;
  mapEmbedUrl?: string;
  tiktok?: { url: string };
  instagram?: { url: string };
  linktree?: string;
  reviewUrl?: string;
  location?: { lat: number; lng: number };
}

/** The values to keep out of source files, from the settings files as they are now. */
function guardedValues(
  store: StoreFile,
  whatsapp: { phone?: string },
): Guarded[] {
  const values: Guarded[] = [
    ...phoneForms('the store phone', store.phone),
    ...(whatsapp.phone
      ? phoneForms('the WhatsApp number', whatsapp.phone)
      : []),
    { label: 'the address', text: store.address ?? '' },
    { label: 'the opening hours', text: store.hours ?? '' },
    { label: 'the map link', text: store.mapEmbedUrl ?? '' },
    ...(store.location
      ? [
          { label: 'the map pin (latitude)', text: String(store.location.lat) },
          {
            label: 'the map pin (longitude)',
            text: String(store.location.lng),
          },
        ]
      : []),
    { label: 'the TikTok link', text: store.tiktok?.url ?? '' },
    { label: 'the Instagram link', text: store.instagram?.url ?? '' },
    { label: 'the Linktree link', text: store.linktree ?? '' },
    { label: 'the review link', text: store.reviewUrl ?? '' },
  ];
  return values.filter((value) => value.text.length >= MIN_LENGTH);
}

/** One sentence for each guarded value that a file holds. */
function leaksIn(
  files: readonly ScannedFile[],
  values: readonly Guarded[],
): string[] {
  return files.flatMap((file) =>
    values
      .filter((value) => file.text.includes(value.text))
      .map((value) => `${file.path} holds ${value.label}`),
  );
}

/** Every scanned file under src/ and public/, with its text. */
function scannedFiles(): ScannedFile[] {
  return SCANNED_DIRS.flatMap((dir) =>
    readdirSync(join(ROOT, dir), { encoding: 'utf8', recursive: true })
      .map((name) => `${dir}/${name.replaceAll('\\', '/')}`)
      .filter(isScanned)
      .map((path) => ({
        path,
        text: readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n'),
      })),
  );
}

const readSettings = <T>(file: string): T =>
  load(
    readFileSync(join(ROOT, 'src/content/settings', file), 'utf8').replace(
      /\r\n/g,
      '\n',
    ),
  ) as T;

describe('isScanned', () => {
  it.each([
    'src/components/contact/ContactCards.astro',
    'src/lib/seo/manifest.ts',
    'src/pages/robots.txt.ts',
    'src/styles/tokens.json',
    'public/site.webmanifest',
    'public/favicon.svg',
    'public/humans.txt',
    'src/scripts/cart.mjs',
  ])('scans %s', (path) => {
    expect(isScanned(path)).toBe(true);
  });

  it.each([
    'src/content/settings/store.yaml',
    'src/content/products/x.json',
    'src/lib/settings/whatsapp-phone.test.ts',
    'test/e2e/support/content.ts',
    'src/lib/test/fixtures/odd.json',
    'src/lib/checkout/README.md',
    'public/icon-192.png',
    'src/styles/global.css',
  ])('leaves out %s', (path) => {
    expect(isScanned(path)).toBe(false);
  });
});

describe('leaksIn', () => {
  const values: Guarded[] = [
    { label: 'the address', text: 'Calle Uno y Calle Dos' },
  ];

  it('names the file and the kind of value, not the value', () => {
    expect(
      leaksIn(
        [
          { path: 'src/a.ts', text: "const a = 'Calle Uno y Calle Dos';" },
          { path: 'src/b.ts', text: 'const b = 1;' },
        ],
        values,
      ),
    ).toEqual(['src/a.ts holds the address']);
  });

  it('reports one sentence for each value a file holds', () => {
    expect(
      leaksIn(
        [{ path: 'src/a.ts', text: `${TEST_NUMBER} and +${TEST_NUMBER}` }],
        [
          { label: 'the phone (digits)', text: TEST_NUMBER },
          { label: 'the phone (with plus sign)', text: `+${TEST_NUMBER}` },
        ],
      ),
    ).toEqual([
      'src/a.ts holds the phone (digits)',
      'src/a.ts holds the phone (with plus sign)',
    ]);
  });

  it('finds nothing in a file that does not hold the value, even a near miss', () => {
    expect(
      leaksIn([{ path: 'src/a.ts', text: 'Calle Uno y Calle Tres' }], values),
    ).toEqual([]);
  });
});

describe('the guarded values', () => {
  const store = (): StoreFile => ({
    phone: '593986424406',
    address: 'Calle Uno y Calle Dos',
    hours: 'Lunes a viernes, 9:00 a 17:00',
    mapEmbedUrl: 'https://www.google.com/maps/embed?pb=1',
    tiktok: { url: 'https://www.tiktok.com/@t' },
    instagram: { url: 'https://www.instagram.com/i/' },
    linktree: 'https://linktr.ee/x',
  });

  it('lists the phone in its three forms, and the other values once', () => {
    expect(guardedValues(store(), {}).map((v) => v.label)).toEqual([
      'the store phone (digits)',
      'the store phone (as displayed)',
      'the store phone (with plus sign)',
      'the address',
      'the opening hours',
      'the map link',
      'the TikTok link',
      'the Instagram link',
      'the Linktree link',
    ]);
    expect(guardedValues(store(), {}).map((v) => v.text)).toContain(
      '0986424406',
    );
  });

  it('adds the WhatsApp number in its three forms when the WhatsApp settings name one', () => {
    const labels = guardedValues(store(), { phone: TEST_NUMBER }).map(
      (v) => v.label,
    );
    expect(labels).toContain('the WhatsApp number (digits)');
    expect(labels).toContain('the WhatsApp number (as displayed)');
    expect(labels).toContain('the WhatsApp number (with plus sign)');
  });

  it('adds the review link when the store has one', () => {
    expect(
      guardedValues(
        { ...store(), reviewUrl: 'https://g.page/r/abc/review' },
        {},
      ).map((v) => v.label),
    ).toContain('the review link');
  });

  it('adds the map pin in its two coordinates when the store has a location', () => {
    const labels = guardedValues(
      {
        ...store(),
        location: { lat: -0.123863052834484, lng: -78.50218741618566 },
      },
      {},
    ).map((v) => v.label);
    expect(labels).toContain('the map pin (latitude)');
    expect(labels).toContain('the map pin (longitude)');
  });

  it('skips a value shorter than six characters', () => {
    const labels = guardedValues(
      { ...store(), address: '12345', hours: '123456' },
      {},
    ).map((v) => v.label);
    expect(labels).not.toContain('the address');
    expect(labels).toContain('the opening hours');
  });
});

describe('the business profile in the repository', () => {
  const store = readSettings<StoreFile>('store.yaml');
  const whatsapp = readSettings<{ phone?: string }>('whatsapp.yaml');

  it('reads the source and public files', () => {
    const paths = scannedFiles().map((file) => file.path);
    expect(paths).toContain('src/layouts/Layout.astro');
    expect(paths).toContain('src/lib/settings/index.ts');
    expect(paths).toContain('src/pages/site.webmanifest.ts');
  });

  it('guards the values the settings hold now', () => {
    expect(guardedValues(store, whatsapp).length).toBeGreaterThanOrEqual(7);
  });

  it('leaves no phone, address, hours or link typed in a source or public file', () => {
    expect(leaksIn(scannedFiles(), guardedValues(store, whatsapp))).toEqual([]);
  });

  it('embeds the map by the coordinates of the store, with no key', () => {
    const url = new URL(store.mapEmbedUrl ?? '');
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps');
    expect(url.searchParams.get('q')).toMatch(/^-?\d+\.\d+,-?\d+\.\d+$/);
    expect(url.searchParams.get('output')).toBe('embed');
    expect([...url.searchParams.keys()].sort()).toEqual(['output', 'q']);
  });

  it('holds one phone number in the settings, the store phone, with no WhatsApp override', () => {
    expect(store.phone).toMatch(/^\d{8,15}$/);
    expect(whatsapp.phone ?? '').toBe('');
  });
});
