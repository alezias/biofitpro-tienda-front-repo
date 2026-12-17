import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Loader } from 'astro/loaders';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkSkus, withSkuCheck } from './sku-check-loader';

const settings = { prefix: 'BFP', minDigits: 3 };
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0))
    fs.rmSync(d, { recursive: true, force: true });
});

function projectWith(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-sku-'));
  dirs.push(root);
  fs.mkdirSync(path.join(root, 'cats'));
  for (const [name, text] of Object.entries(files))
    fs.writeFileSync(path.join(root, 'cats', name), text);
  return pathToFileURL(`${root}${path.sep}`);
}

type Entry = {
  id: string;
  data: {
    sku: string;
    variants: { title: string; sku: string }[];
    categories: ({ collection: string; id: string } | string)[];
  };
};
const entry = (id: string, sku: string, categories: string[]): Entry => ({
  id,
  data: {
    sku,
    variants: [{ title: 'Default', sku }],
    categories: categories.map((c) => ({ collection: 'categories', id: c })),
  },
});
const context = (root: URL, entries: Entry[]) =>
  ({ config: { root }, store: { values: () => entries } }) as never;

describe('checkSkus', () => {
  it('passes a catalog whose SKUs match its category codes', async () => {
    const root = projectWith({
      'proteinas.yaml': 'title: P\nskuCode: PRO\n',
      'notes.txt': 'skuCode: ZZZ',
    });
    await expect(
      checkSkus(context(root, [entry('whey', 'BFP-PRO-001', ['proteinas'])]), {
        settings,
        format: true,
        categoriesDir: 'cats',
      }),
    ).resolves.toBeUndefined();
  });

  it('throws every problem, naming the entries', async () => {
    const root = projectWith({ 'proteinas.json': '  "skuCode": "PRO",\n' });
    await expect(
      checkSkus(
        context(root, [
          entry('a', 'BFP-PRO-001', ['proteinas']),
          entry('b', 'BFP-PRO-001', ['proteinas']),
        ]),
        { settings, format: true, categoriesDir: 'cats' },
      ),
    ).rejects.toThrow(/"BFP-PRO-001" is used by product a and product b/);
  });

  it('handles string category refs and a missing categories folder', async () => {
    const root = projectWith({});
    const e: Entry = {
      id: 'x',
      data: {
        sku: 'whatever',
        variants: [{ title: 'Default', sku: 'whatever' }],
        categories: ['c'],
      },
    };
    await expect(
      checkSkus(context(root, [e]), {
        settings,
        format: false,
        categoriesDir: 'missing',
      }),
    ).resolves.toBeUndefined();
    await expect(
      checkSkus(context(root, [e]), { settings, format: false }),
    ).resolves.toBeUndefined();
  });
});

describe('withSkuCheck', () => {
  it('runs the wrapped loader, then the check, keeping the loader properties', async () => {
    const load = vi.fn();
    const wrapped = withSkuCheck(
      { name: 'glob', load, extra: 1 } as never as Loader,
      { settings, format: false },
    );
    expect((wrapped as never as { extra: number }).extra).toBe(1);
    const root = projectWith({});
    await wrapped.load(context(root, []) as never);
    expect(load).toHaveBeenCalled();
  });

  it('leaves a loader without load() untouched', () => {
    const stub = { name: 'stub' } as never;
    expect(withSkuCheck(stub, { settings, format: false })).toBe(stub);
  });
});
