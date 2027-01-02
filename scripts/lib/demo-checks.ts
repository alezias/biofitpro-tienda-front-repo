// The checks on the built demo, run after every demo build. The demo is public, so a build that would be indexed,
// would measure visitors, would send orders to the store or would still show the store fails instead.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { TEST_WHATSAPP_PHONE } from '../../src/lib/settings/whatsapp-phone.ts';
import { SAVED_DATA_KEYS } from '../../src/lib/store-names.ts';

/** A file by its path under the folder it was read from, with forward slashes. */
type Files = ReadonlyMap<string, Buffer>;

export interface DemoSite {
  /** The built demo. */
  built: Files;
  /** The store's own public/ folder. */
  storePublic: Files;
  /** The store's own numbers, from its settings. */
  storePhones: readonly string[];
  /** The test number the demo's settings name, when they name one. */
  testPhone?: string;
  /** What the store says it sells, when its settings say it. */
  storeLine?: string;
  /** The letters the store's order references start with, when its settings set them. */
  storeOrderPrefix?: string;
}

const TEXT_FILE =
  /(?:\.(?:html|js|mjs|css|json|xml|txt|webmanifest|svg)|_headers)$/;
/** Files of the store's public/ that the demo shares: the fonts, their licence and the response headers. */
const SHARED_PUBLIC = /^(?:fonts\/|_headers$)/;
/** The names under which the browser keeps the theme, the cart and the orders. A visitor never reads them. */
const SAVED_DATA_KEY_PATTERN = new RegExp(SAVED_DATA_KEYS.join('|'), 'g');
const STORE_NAME = /biofit/i;
const NOINDEX = /<meta name="robots" content="noindex[^"]*"/;
const CLOSED_ROBOTS = 'User-agent: *\nDisallow: /\n';
/** A number in the data the cart reads from the page, with its quotes plain or escaped. */
const PHONE_FIELD =
  /(?:"|&quot;|&#34;)phone(?:"|&quot;|&#34;):(?:"|&quot;|&#34;)(\d+)/g;
/** The letters of the order reference in the data the cart reads, with its quotes plain or escaped. */
const PREFIX_FIELD =
  /(?:"|&quot;|&#34;)orderPrefix(?:"|&quot;|&#34;):(?:"|&quot;|&#34;)([A-Z0-9]+)/g;
/** Classes the header and every page use: Tailwind writes them only when it read the sources. */
const UTILITIES = ['.bg-surface{', '.text-ink{'];

/** True when the text holds the number, however it is spaced, with its country code or a leading 0. */
export function holdsPhone(text: string, phone: string): boolean {
  const national = phone.slice(3).split('').join('[\\s-]*');
  const code = phone.slice(0, 3).split('').join('[\\s-]*');
  return new RegExp(`(?:${code}|0)[\\s-]*${national}`).test(text);
}

/** What is wrong with the built demo, one line each; empty when nothing is. */
export function checkDemoSite({
  built,
  storePublic,
  storePhones,
  storeLine,
  storeOrderPrefix,
  testPhone = TEST_WHATSAPP_PHONE,
}: DemoSite): string[] {
  const problems: string[] = [];
  const pages = [...built.keys()].filter((path) => path.endsWith('.html'));
  if (pages.length === 0) problems.push('No page was built.');
  if (storePhones.length === 0) {
    problems.push("The store's number was not found in its settings.");
  }
  if (built.get('robots.txt')?.toString() !== CLOSED_ROBOTS) {
    problems.push('robots.txt does not close the whole site.');
  }

  let css = '';
  let orderLinks = 0;
  for (const [path, bytes] of built) {
    const own = storePublic.get(path);
    if (own && !SHARED_PUBLIC.test(path) && own.equals(bytes)) {
      problems.push(
        `${path} is the store's own file: add demo/public/${path}.`,
      );
    }
    if (!TEXT_FILE.test(path)) continue;
    const text = bytes.toString();
    if (STORE_NAME.test(text.replace(SAVED_DATA_KEY_PATTERN, ''))) {
      problems.push(`${path} names the store (BioFitPro).`);
    }
    if (storePhones.some((phone) => holdsPhone(text, phone))) {
      problems.push(`${path} holds the store's number.`);
    }
    if (storeLine && text.includes(storeLine)) {
      problems.push(`${path} says what the store sells.`);
    }
    if (path.endsWith('.css')) css += text;
    if (!path.endsWith('.html')) continue;
    if (!NOINDEX.test(text)) problems.push(`${path} may be indexed.`);
    if (text.includes(' data-analytics=')) {
      problems.push(`${path} has analytics on.`);
    }
    const numbers = [
      ...text.matchAll(/wa\.me\/(\d+)/g),
      ...text.matchAll(PHONE_FIELD),
    ].map((match) => match[1]);
    orderLinks += numbers.length;
    const prefixes = [...text.matchAll(PREFIX_FIELD)].map((match) => match[1]);
    if (storeOrderPrefix && prefixes.includes(storeOrderPrefix)) {
      problems.push(`${path} names orders with the store's letters.`);
    }
    if (numbers.some((number) => number !== testPhone)) {
      problems.push(
        `${path} orders from a number that is not the test number.`,
      );
    }
    for (const [, style] of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      css += style;
    }
  }
  if (orderLinks === 0) problems.push('No page has a WhatsApp number.');
  if (!UTILITIES.every((utility) => css.includes(utility))) {
    problems.push(
      'The pages have no styles: Tailwind did not read the sources.',
    );
  }
  return problems;
}

/** Every file under `dir`, at any depth. */
function readFiles(dir: string): Files {
  return new Map(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const full = join(entry.parentPath, entry.name);
        return [
          relative(dir, full).split(sep).join('/'),
          readFileSync(full),
        ] as const;
      }),
  );
}

/** The numbers the store's settings name: the store's phone and, when set, its own WhatsApp number. */
function storeNumbers(root: string): string[] {
  return ['store', 'whatsapp'].flatMap((group) => {
    const text = readFileSync(
      join(root, 'src/content/settings', `${group}.yaml`),
      'utf8',
    );
    const phone = /^phone:\s*["']?(\d+)/m.exec(text)?.[1];
    return phone && phone !== TEST_WHATSAPP_PHONE ? [phone] : [];
  });
}

/** A one-line text of the store settings, or nothing when the file does not set it. */
function storeText(root: string, key: string): string | undefined {
  const text = readFileSync(
    join(root, 'src/content/settings/store.yaml'),
    'utf8',
  );
  return new RegExp(`^${key}:[ \\t]*["']?([^"'\\r\\n]+)`, 'm').exec(text)?.[1];
}

/** The test number of the demo's own settings, or nothing when they leave it empty. */
function demoTestPhone(root: string): string | undefined {
  const file = join(root, 'demo/src/content/settings/whatsapp.yaml');
  if (!existsSync(file)) return undefined;
  const text = readFileSync(file, 'utf8');
  return /^testPhone:[ \t]*["']?(\d+)/m.exec(text)?.[1];
}

/** What the checks read: the demo built in `builtDir`, and the store at `root` it must not show. */
export function readDemoSite(root: string, builtDir: string): DemoSite {
  return {
    built: readFiles(builtDir),
    storePublic: readFiles(join(root, 'public')),
    storePhones: storeNumbers(root),
    storeLine: storeText(root, 'businessLine'),
    storeOrderPrefix: storeText(root, 'orderPrefix'),
    testPhone: demoTestPhone(root),
  };
}
