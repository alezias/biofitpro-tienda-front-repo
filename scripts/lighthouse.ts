// Measures the live store with Lighthouse in phone mode and prints a table of scores:
//   npm run lighthouse                                   home, Tienda and one product page
//   npm run lighthouse -- contacto/ tienda/              other pages (Git Bash rewrites a leading slash)
//   npm run lighthouse -- --site https://example.com     another address, such as staging
// Each page is measured 3 times and the table shows the middle value, because one run can be off by several points.
// Every run's report is kept in reports/lighthouse/. Needs Chrome. npm downloads Lighthouse on the first use, so it
// is not a dependency of the project.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { LIVE_SITE_URL } from '../src/lib/store-names.ts';

const LIGHTHOUSE = 'lighthouse@13.9.1';
const DEFAULT_PAGES = ['/', '/tienda/', '/producto/whey-protein/'];
const RUNS = 3;
const OUT_DIR = 'reports/lighthouse';

const CATEGORIES = [
  ['Performance', 'performance'],
  ['Accessibility', 'accessibility'],
  ['Best practices', 'best-practices'],
  ['SEO', 'seo'],
] as const;

const TIMINGS = [
  ['Main content (s)', 'largest-contentful-paint', 1000],
  ['Blocked (ms)', 'total-blocking-time', 1],
  ['Layout shift', 'cumulative-layout-shift', 1],
] as const;

/** Column name to value, one row of the printed table. */
export type Row = Record<string, number>;

/** The pages to measure, as full addresses. The leading slash is optional. */
export function pageUrls(site: string, pages: readonly string[]): string[] {
  const { origin } = new URL(site);
  return (pages.length > 0 ? pages : DEFAULT_PAGES).map((page) => {
    if (!/^[\w./-]+$/.test(page)) {
      throw new Error(`"${page}" is not a page path such as tienda/`);
    }
    return `${origin}/${page.replace(/^\/+/, '')}`;
  });
}

function numberAt(report: unknown, ...keys: readonly string[]): number {
  let value: unknown = report;
  for (const key of keys) {
    value =
      typeof value === 'object' && value !== null && Object.hasOwn(value, key)
        ? (value as Record<string, unknown>)[key]
        : undefined;
  }
  if (typeof value !== 'number') {
    throw new Error(`The Lighthouse report has no ${keys.join('.')}`);
  }
  return value;
}

/** The scores (0 to 100) and timings of one Lighthouse JSON report. */
export function readReport(report: unknown): Row {
  return Object.fromEntries([
    ...CATEGORIES.map(([name, id]) => [
      name,
      Math.round(numberAt(report, 'categories', id, 'score') * 100),
    ]),
    ...TIMINGS.map(([name, id, unit]) => [
      name,
      numberAt(report, 'audits', id, 'numericValue') / unit,
    ]),
  ]);
}

/** The middle value of each column, for an odd number of runs. */
export function middleRow(rows: readonly Row[]): Row {
  const [first = {}] = rows;
  return Object.fromEntries(
    Object.keys(first).map((name) => {
      const values = rows.map((row) => row[name] ?? 0).sort((a, b) => a - b);
      const middle = values[Math.floor(values.length / 2)] ?? 0;
      return [name, Math.round(middle * 100) / 100];
    }),
  );
}

function measure(url: string, outPath: string): Row {
  // npm's own file, started with node: npx is a .cmd file on Windows, which would need a shell.
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Start this with: npm run lighthouse');
  const result = spawnSync(
    process.execPath,
    [
      npm,
      'exec',
      '--yes',
      '--',
      LIGHTHOUSE,
      url,
      '--quiet',
      '--chrome-flags=--headless=new',
      '--output=json',
      '--output=html',
      `--output-path=${outPath}`,
    ],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) {
    throw new Error(
      `Lighthouse could not measure ${url}\n${result.error?.message ?? result.stderr}`,
    );
  }
  return readReport(
    JSON.parse(readFileSync(`${outPath}.report.json`, 'utf8')) as unknown,
  );
}

function main(): void {
  const { values, positionals } = parseArgs({
    options: { site: { type: 'string', default: LIVE_SITE_URL } },
    allowPositionals: true,
  });
  const urls = pageUrls(values.site, positionals);
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });

  const table: Record<string, Row> = {};
  for (const [index, url] of urls.entries()) {
    const rows: Row[] = [];
    for (let run = 1; run <= RUNS; run += 1) {
      console.log(`${url} (${run} of ${RUNS})`);
      rows.push(measure(url, `${OUT_DIR}/page${index + 1}-run${run}`));
    }
    table[new URL(url).pathname] = middleRow(rows);
  }
  console.table(table);
  console.log(`Full reports: ${OUT_DIR}/`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
