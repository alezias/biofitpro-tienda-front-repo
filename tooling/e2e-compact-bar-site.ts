// A second copy of the built site whose product page has the compact phone bar (`mobileBar: "compact"`), served
// for the browser suite beside the normal build. The shipped setting is "labeled", and a built site cannot switch
// the style, so the specs of the compact bar read this copy. It copies the sources into reports/e2e/ (ignored by
// git, where Node still finds the repository's node_modules above it), changes that one line in the copy, builds
// it and serves it. The files of the repository are never touched.
// Started by tooling/playwright.config.ts as a web server: `node tooling/e2e-compact-bar-site.ts <port>`.
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { build, preview } from 'astro';

const ROOT = join(import.meta.dirname, '..');
const COPY = join(ROOT, 'reports', 'e2e', 'compact-bar-site');
const PRODUCT_PAGE = join('src', 'content', 'pages', 'product.yaml');
const SHIPPED = /^mobileBar: "labeled"$/m;
const PORT = Number(process.argv[2]);
if (!Number.isInteger(PORT) || PORT <= 0)
  throw new Error('Usage: node tooling/e2e-compact-bar-site.ts <port>');

rmSync(COPY, { recursive: true, force: true });
mkdirSync(COPY, { recursive: true });
for (const name of [
  'src',
  'public',
  'astro.config.mjs',
  'tsconfig.json',
  'package.json',
])
  cpSync(join(ROOT, name), join(COPY, name), { recursive: true });

const page = readFileSync(join(COPY, PRODUCT_PAGE), 'utf8');
if (!SHIPPED.test(page))
  throw new Error(
    `${PRODUCT_PAGE} no longer sets mobileBar: "labeled"; update this script to the shipped value.`,
  );
writeFileSync(
  join(COPY, PRODUCT_PAGE),
  page.replace(SHIPPED, 'mobileBar: "compact"'),
);

await build({ root: COPY, logLevel: 'warn' });
await preview({
  root: COPY,
  logLevel: 'warn',
  server: { host: '127.0.0.1', port: PORT },
});
