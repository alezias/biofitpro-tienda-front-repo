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
        language: 'en',
      }),
    ).resolves.toBeUndefined();
  });

  it('throws every problem, naming the entries, the first on the first line', async () => {
    const root = projectWith({ 'proteinas.json': '  "skuCode": "PRO",\n' });
    const error = await checkSkus(
      context(root, [
        entry('a', 'BFP-PRO-001', ['proteinas']),
        entry('b', 'BFP-PRO-001', ['proteinas']),
      ]),
      { settings, format: true, categoriesDir: 'cats', language: 'en' },
    ).then(
      () => undefined,
      (e: Error) => e.message,
    );
    expect(error).toBe(
      'SKU "BFP-PRO-001" is used by product a and product b. Next free: BFP-PRO-002.\n' +
        'npm run sku:next -- <CODE> prints the next free SKU.',
    );
  });

  it('puts the first problem on the first line in Spanish, the rest below it, and the tip last', async () => {
    const root = projectWith({ 'proteinas.yaml': 'skuCode: PRO\n' });
    const error = await checkSkus(
      context(root, [
        entry('a', 'BFP-PRO-001', ['proteinas']),
        entry('b', 'BFP-PRO-001', ['proteinas']),
        entry('c', 'BFP-PRO-002', ['misc']),
      ]),
      { settings, format: true, categoriesDir: 'cats', language: 'es' },
    ).then(
      () => undefined,
      (e: Error) => e.message,
    );
    expect(error).toBe(
      [
        'El SKU "BFP-PRO-001" lo usan el producto a y el producto b. Siguiente libre: BFP-PRO-003.',
        '  Producto c: el SKU "BFP-PRO-002" tiene el código de categoría PRO, pero sus categorías (misc) no tienen skuCode.',
        'npm run sku:next -- <CÓDIGO> muestra el siguiente SKU libre.',
      ].join('\n'),
    );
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
        language: 'en',
      }),
    ).resolves.toBeUndefined();
    await expect(
      checkSkus(context(root, [e]), {
        settings,
        format: false,
        language: 'en',
      }),
    ).resolves.toBeUndefined();
  });
});

describe('withSkuCheck', () => {
  it('runs the wrapped loader, then the check, keeping the loader properties', async () => {
    const load = vi.fn();
    const wrapped = withSkuCheck(
      { name: 'glob', load, extra: 1 } as never as Loader,
      { settings, format: false, language: 'en' },
    );
    expect((wrapped as never as { extra: number }).extra).toBe(1);
    const root = projectWith({});
    await wrapped.load(context(root, []) as never);
    expect(load).toHaveBeenCalled();
  });

  it('leaves a loader without load() untouched', () => {
    const stub = { name: 'stub' } as never;
    expect(
      withSkuCheck(stub, { settings, format: false, language: 'en' }),
    ).toBe(stub);
  });
});
