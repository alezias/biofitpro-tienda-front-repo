#!/usr/bin/env node
/**
 * Prints the next free SKU for a category code, from the SKUs in src/content/products/.
 * Usage: npm run sku:next -- <CODE>          e.g. npm run sku:next -- PRO  →  BFP-PRO-014
 *        npm run sku:next                    lists every category code and its next SKU
 * The prefix and number width come from src/data/settings/sku.json; category codes are the
 * `skuCode` of the files in src/content/categories/. Same rules as the build (src/lib/commerce/sku.ts).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import yaml from 'js-yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function loadSkuModule() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'njx-sku-'));
  const outfile = path.join(dir, 'sku.mjs');
  try {
    await build({
      entryPoints: [path.join(root, 'src/lib/commerce/sku.ts')],
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      outfile,
      logLevel: 'silent',
    });
    return await import(pathToFileURL(outfile).href);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function readDir(dir, extensions) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full, { recursive: true })
    .map(String)
    .filter((f) => extensions.includes(path.extname(f)))
    .map((f) => ({
      file: path.join(dir, f),
      text: fs.readFileSync(path.join(full, f), 'utf8'),
    }));
}

const frontmatter = (text) =>
  yaml.load(/^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '') ?? {};

const { nextSku } = await loadSkuModule();
const settings = JSON.parse(
  fs.readFileSync(path.join(root, 'src/data/settings/sku.json'), 'utf8'),
);

const skus = readDir('src/content/products', ['.md', '.mdx']).flatMap(
  ({ text }) => {
    const d = frontmatter(text);
    return [d.sku, ...(d.variants ?? []).map((v) => v.sku)].filter(
      (s) => typeof s === 'string',
    );
  },
);

const codes = new Map(
  readDir('src/content/categories', ['.yaml', '.yml', '.json'])
    .map(({ file, text }) => [
      (file.endsWith('.json') ? JSON.parse(text) : yaml.load(text))?.skuCode,
      path.basename(file).replace(/\.\w+$/, ''),
    ])
    .filter(([code]) => typeof code === 'string'),
);

const code = process.argv
  .slice(2)
  .find((a) => !a.startsWith('-'))
  ?.toUpperCase();
if (!code) {
  if (!codes.size)
    console.log(
      'No category has a skuCode yet: add one to a file in src/content/categories/.',
    );
  for (const [c, category] of codes)
    console.log(
      `${c.padEnd(6)} ${nextSku(skus, c, settings).padEnd(16)} (${category})`,
    );
  process.exit(0);
}
if (!codes.has(code)) {
  console.error(
    `No category has skuCode "${code}". Known codes: ${[...codes.keys()].join(', ') || 'none'}.`,
  );
  process.exit(1);
}
console.log(nextSku(skus, code, settings));
