import { readdirSync, readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it, vi } from 'vitest';
import { settingsSchema } from '../settings/schema';
import { buildSearchIndex, prepareSearch, searchEntries } from './search';

const CONTENT = fileURLToPath(new URL('../../content/', import.meta.url));

/** The files of a content folder as content-collection entries: id, parsed data and body. */
function entriesOf(folder: string, extensions: string[]): unknown[] {
  return readdirSync(`${CONTENT}${folder}`)
    .filter((file) => extensions.includes(extname(file)))
    .map((file) => {
      const text = readFileSync(`${CONTENT}${folder}/${file}`, 'utf8');
      const id = basename(file, extname(file));
      if (extname(file) !== '.md') return { id, data: load(text) };
      const [, frontmatter = '', ...body] = text.split(/^---\s*$/m);
      return { id, data: load(frontmatter), body: body.join('---').trim() };
    });
}

vi.mock('astro:content', () => ({
  getCollection: async (name: string) =>
    name === 'products'
      ? entriesOf('products', ['.md']).map((entry) => {
          const e = entry as { data: Record<string, unknown> };
          return {
            ...e,
            data: { tags: [], categories: [], images: [], ...e.data },
          };
        })
      : entriesOf('categories', ['.yaml', '.yml', '.json']),
  getEntry: async () => undefined,
}));

const { listCollections, listProducts } = await import('../commerce/content');

describe('the popular search terms', () => {
  const searchSettings = () => {
    const parsed = settingsSchema().parse(
      load(readFileSync(`${CONTENT}settings/search.yaml`, 'utf8')),
    );
    if (parsed.kind !== 'search') throw new Error('search.yaml is not search');
    return parsed;
  };

  it('are listed in the settings', () => {
    expect(searchSettings().popular.length).toBeGreaterThan(0);
  });

  it('each find at least one product of the real catalog', async () => {
    const [products, collections] = await Promise.all([
      listProducts(),
      listCollections(),
    ]);
    expect(products.length).toBeGreaterThan(0);
    const index = prepareSearch(
      buildSearchIndex(products, collections, () => null),
    );
    const withoutResults = searchSettings().popular.filter(
      (term) => searchEntries(index, term).length === 0,
    );
    expect(withoutResults).toEqual([]);
  });
});
