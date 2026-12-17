#!/usr/bin/env node
/**
 * End-to-end check of COMMERCE_PROVIDER=shopify without a live store.
 *
 * Starts a local server that answers the Storefront API queries from
 * test/fixtures/shopify/*.json (paginated two items per page, so the loader's
 * cursor handling runs), builds the site against it through the Shopify content
 * loader, and checks the pages it produced.
 *
 * Usage: npm run test:shopify
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = path.join(root, 'test/fixtures/shopify');
const products = JSON.parse(
  fs.readFileSync(path.join(fixtures, 'products.json'), 'utf8'),
);
const collections = JSON.parse(
  fs.readFileSync(path.join(fixtures, 'collections.json'), 'utf8'),
);
const TOKEN = 'fixture-token';
const PAGE = 2;

const requests = [];

function page(items, after) {
  const start = after ? Number(after) : 0;
  const nodes = items.slice(start, start + PAGE);
  const next = start + PAGE;
  return {
    pageInfo: { hasNextPage: next < items.length, endCursor: String(next) },
    nodes,
  };
}

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    const send = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };
    if (req.headers['x-shopify-storefront-access-token'] !== TOKEN)
      return send(401, { errors: [{ message: 'bad token' }] });
    const { query, variables } = JSON.parse(body);
    requests.push({
      query: query.match(/query (\w+)/)?.[1] ?? 'unknown',
      after: variables.after,
    });
    if (/\bproducts\(/.test(query))
      return send(200, { data: { products: page(products, variables.after) } });
    if (/\bcollections\(/.test(query))
      return send(200, {
        data: { collections: page(collections, variables.after) },
      });
    send(200, { errors: [{ message: 'unexpected query' }] });
  });
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
function run(command, args, options) {
  return new Promise((resolve) => {
    const child = spawn(command, args, options);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'njx-shopify-'));

let failed = false;
const check = (ok, message) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${message}`);
  if (!ok) failed = true;
};

try {
  // Async spawn: the fixture server runs in this process and must keep answering during the build.
  const build = await run(
    process.execPath,
    [
      path.join(root, 'node_modules/astro/bin/astro.mjs'),
      'build',
      '--outDir',
      outDir,
    ],
    {
      cwd: root,
      env: {
        ...process.env,
        COMMERCE_PROVIDER: 'shopify',
        PUBLIC_SHOPIFY_DOMAIN: 'fixture.myshopify.com',
        PUBLIC_SHOPIFY_STOREFRONT_TOKEN: TOKEN,
        SHOPIFY_STOREFRONT_ENDPOINT: `http://127.0.0.1:${port}/api/graphql.json`,
      },
    },
  );
  if (build.status !== 0) {
    console.error(build.stdout, build.stderr);
    check(false, 'astro build in shopify mode');
  } else {
    check(true, 'astro build in shopify mode');
    const read = (p) =>
      fs.existsSync(path.join(outDir, p))
        ? fs.readFileSync(path.join(outDir, p), 'utf8')
        : '';
    for (const p of products)
      check(
        read(`products/${p.handle}/index.html`).includes(p.title),
        `product page ${p.handle}`,
      );
    for (const c of collections)
      check(
        read(`collections/${c.handle}/index.html`).includes(c.title),
        `collection page ${c.handle}`,
      );
    check(
      read('products/fixture-apron/index.html').includes(
        '<strong>Fixture Apron</strong>',
      ),
      'descriptionHtml rendered',
    );
    check(
      read('products/fixture-mug/index.html').includes(
        'https://cdn.shopify.com/s/files/fixture/fixture-mug.jpg',
      ),
      'remote image URL kept',
    );
    check(
      read('products/fixture-mug/index.html').includes(
        'data-variant-sku="FIX-FIXTURE-MUG-2"',
      ),
      'variant SKU from Shopify',
    );
    const towel = products.find((p) => p.handle === 'fixture-towel').variants
      .nodes[0];
    check(
      read('products/fixture-towel/index.html').includes(
        `data-variant-sku="${towel.id}"`,
      ),
      'variant without a SKU falls back to its id',
    );
    check(
      !fs.existsSync(path.join(outDir, 'products/ship-it-tee')),
      'local content catalog not used',
    );
    check(
      read('about/index.html').length > 0,
      'pages collection still built from local files',
    );
    const productPages = requests.filter((r) => r.query === 'Products').length;
    check(
      productPages === Math.ceil(products.length / PAGE),
      `paginated products query (${productPages} requests)`,
    );
  }
} finally {
  server.close();
  fs.rmSync(outDir, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
