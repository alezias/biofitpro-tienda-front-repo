#!/usr/bin/env node
/**
 * End-to-end check of COMMERCE_PROVIDER=shopify without a live store.
 *
 * Starts a local server that answers the Storefront API queries from
 * ./fixtures/*.json (paginated two items per page, and one variant per page, so
 * the loader's cursor handling runs for the products and for their variants),
 * builds the site against it through the Shopify content loader, and checks the
 * pages it produced.
 *
 * The build runs on a copy of the site under reports/. The store's content names
 * its own products and categories, which the fixture catalog does not have, so in
 * the copy the home page drops them and every category link points at the shop.
 *
 * Usage: npm run test:shopify
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dump, load } from 'js-yaml';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const fixtures = path.join(here, 'fixtures');
const products = JSON.parse(
  fs.readFileSync(path.join(fixtures, 'products.json'), 'utf8'),
);
const collections = JSON.parse(
  fs.readFileSync(path.join(fixtures, 'collections.json'), 'utf8'),
);
const TOKEN = 'fixture-token';
const PAGE = 2;

const requests = [];

function page(items, after, size = PAGE) {
  const start = after ? Number(after) : 0;
  const nodes = items.slice(start, start + size);
  const next = start + size;
  return {
    pageInfo: { hasNextPage: next < items.length, endCursor: String(next) },
    nodes,
  };
}

/** The product with its first variant only, so the loader must ask for the others. */
const firstVariant = (product) => ({
  ...product,
  variants: page(product.variants.nodes, null, 1),
});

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
      return send(200, {
        data: { products: page(products.map(firstVariant), variables.after) },
      });
    if (/\bproduct\(/.test(query)) {
      const product = products.find((p) => p.id === variables.id);
      return send(200, {
        data: {
          product: {
            variants: page(product.variants.nodes, variables.after, 1),
          },
        },
      });
    }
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

// Inside the repository, so the copy finds node_modules; reports/ is ignored by git and the tools.
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
const site = fs.mkdtempSync(path.join(root, 'reports/shopify-fixture-'));
const outDir = path.join(site, 'dist');

function copySite() {
  for (const entry of [
    'src',
    'public',
    'astro.config.mjs',
    'package.json',
    'tsconfig.json',
  ])
    fs.cpSync(path.join(root, entry), path.join(site, entry), {
      recursive: true,
    });
  const content = path.join(site, 'src/content');
  for (const name of fs.readdirSync(content, { recursive: true })) {
    if (!/\.(ya?ml|md)$/.test(name)) continue;
    const file = path.join(content, name);
    const text = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, text.replace(/\/tienda\/[a-z0-9-]+\//g, '/tienda/'));
  }
  const home = path.join(content, 'pages/home.yaml');
  const page = load(fs.readFileSync(home, 'utf8'));
  page.sections = page.sections.filter(
    (section) => !section.handles && !section.products,
  );
  for (const section of page.sections) {
    delete section.featuredProduct;
    delete section.packshots;
  }
  fs.writeFileSync(home, dump(page));
}

let failed = false;
const check = (ok, message) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${message}`);
  if (!ok) failed = true;
};

try {
  copySite();
  // Async spawn: the fixture server runs in this process and must keep answering during the build.
  const build = await run(
    process.execPath,
    [path.join(root, 'node_modules/astro/bin/astro.mjs'), 'build'],
    {
      cwd: site,
      env: {
        ...process.env,
        COMMERCE_PROVIDER: 'shopify',
        // Unset, so the checkout is the catalog's own, whatever the machine says.
        CHECKOUT_PROVIDER: '',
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
    // The product page hands its variants to the browser as JSON in an attribute.
    const skuInPage = (sku) => `&quot;sku&quot;:&quot;${sku}&quot;`;
    for (const p of products)
      check(
        read(`producto/${p.handle}/index.html`).includes(p.title),
        `product page ${p.handle}`,
      );
    for (const c of collections)
      check(
        read(`tienda/${c.handle}/index.html`).includes(c.title),
        `collection page ${c.handle}`,
      );
    check(
      read('producto/fixture-apron/index.html').includes(
        '<strong>Fixture Apron</strong>',
      ),
      'descriptionHtml rendered',
    );
    check(
      read('producto/fixture-mug/index.html').includes(
        'https://cdn.shopify.com/s/files/fixture/fixture-mug.jpg',
      ),
      'remote image URL kept',
    );
    check(
      read('producto/fixture-mug/index.html').includes(
        skuInPage('FIX-FIXTURE-MUG-2'),
      ),
      'variant SKU from Shopify',
    );
    check(
      read('producto/fixture-mug/index.html').includes(
        skuInPage('FIX-FIXTURE-MUG-3'),
      ),
      'variant on the third page of variants',
    );
    const towel = products.find((p) => p.handle === 'fixture-towel').variants
      .nodes[0];
    check(
      read(`producto/fixture-towel/index.html`).includes(skuInPage(towel.id)),
      'variant without a SKU falls back to its id',
    );
    check(
      !fs.existsSync(path.join(outDir, 'producto/whey-protein')),
      'local content catalog not used',
    );
    check(
      read('nosotros/index.html').length > 0,
      'pages collection still built from local files',
    );
    check(
      read('index.html').includes('data-checkout="shopify"'),
      'Shopify checkout by default',
    );
    const productPages = requests.filter((r) => r.query === 'Products').length;
    check(
      productPages === Math.ceil(products.length / PAGE),
      `paginated products query (${productPages} requests)`,
    );
    const variantPages = requests.filter((r) => r.query === 'Variants').length;
    const laterVariants = products.reduce(
      (n, p) => n + p.variants.nodes.length - 1,
      0,
    );
    check(
      variantPages === laterVariants,
      `variant pages after the first (${variantPages} requests)`,
    );
  }
} finally {
  server.close();
  fs.rmSync(site, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
