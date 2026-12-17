#!/usr/bin/env node
/**
 * One-off migration: splits a single-file catalog (the old src/data/mock-catalog.json
 * shape: { collections: [...], products: [...] }) into content collection files:
 *
 *   src/content/products/<handle>.md        frontmatter + Markdown description
 *   src/content/categories/<handle>.yaml    one file per collection
 *   src/assets/products/<image>             images copied from public/ so Astro's
 *                                           image() can optimize them
 *
 * Usage: node scripts/split-catalog.mjs [catalog.json] [--force]
 * Existing files are left alone unless --force is given.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(
  path.dirname(
    new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  ),
  '..',
);
const args = process.argv.slice(2);
const force = args.includes('--force');
const input = path.resolve(
  root,
  args.find((a) => !a.startsWith('--')) ?? 'src/data/mock-catalog.json',
);

const productsDir = path.join(root, 'src/content/products');
const categoriesDir = path.join(root, 'src/content/categories');
const assetsDir = path.join(root, 'src/assets/products');

/** Minimal YAML emitter for plain JSON data (strings are JSON-quoted, which is valid YAML). */
function toYaml(value, indent = '') {
  if (Array.isArray(value)) {
    if (value.length === 0) return ' []';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          const body = toYaml(item, `${indent}  `).replace(/^\n\s*/, '');
          return `\n${indent}- ${body}`;
        }
        return `\n${indent}-${toYaml(item, `${indent}  `)}`;
      })
      .join('');
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `\n${indent}${k}:${toYaml(v, `${indent}  `)}`)
      .join('');
  }
  if (typeof value === 'string') return ` ${JSON.stringify(value)}`;
  return ` ${value}`;
}

function write(file, content) {
  if (fs.existsSync(file) && !force) {
    console.log(`skip  ${path.relative(root, file)} (exists)`);
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`write ${path.relative(root, file)}`);
}

/** Copies a public/ image into src/assets/products and returns its path relative to `fromDir`. */
function localImage(src, fromDir) {
  if (/^https?:\/\//.test(src)) return src;
  const from = path.join(root, 'public', src);
  if (!fs.existsSync(from)) throw new Error(`image not found: public${src}`);
  const to = path.join(assetsDir, path.basename(src));
  if (!fs.existsSync(to)) {
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.copyFileSync(from, to);
    console.log(`copy  ${path.relative(root, to)}`);
  }
  return path.relative(fromDir, to).replaceAll('\\', '/');
}

const catalog = JSON.parse(fs.readFileSync(input, 'utf8'));

catalog.collections.forEach((c, order) => {
  const data = {
    id: c.id,
    title: c.title,
    description: c.description ?? '',
    order,
  };
  if (c.image)
    data.image = {
      src: localImage(c.image.src, categoriesDir),
      alt: c.image.alt ?? c.title,
    };
  write(
    path.join(categoriesDir, `${c.handle}.yaml`),
    `${toYaml(data).trimStart()}\n`,
  );
});

catalog.products.forEach((p, order) => {
  const data = {
    id: p.id,
    title: p.title,
    // SKU: required by the schema. Taken from the source, else derived from the id.
    sku: p.sku ?? String(p.id).toUpperCase(),
    images: p.images.map((i) => ({
      src: localImage(i.src, productsDir),
      alt: i.alt,
    })),
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku ?? String(v.id).toUpperCase(),
      title: v.title,
      price: v.price,
      available: v.available,
    })),
    reviewNote: p.reviewNote,
    catalogPage: p.catalogPage,
    tags: p.tags,
    categories: p.collectionHandles,
    order,
  };
  write(
    path.join(productsDir, `${p.handle}.md`),
    `---${toYaml(data)}\n---\n\n${p.description.trim()}\n`,
  );
});
