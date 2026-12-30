import type { Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { describe, expect, it, vi } from 'vitest';
import {
  checkFixedSet,
  checkStore,
  type DocumentRef,
  OPTIONAL_SETTINGS_DOCUMENTS,
  PAGE_DOCUMENTS,
  REQUIRED_SETTINGS_DOCUMENTS,
  withFixedSet,
} from './fixed-set-loader';
import { pageSchemas } from './pages/schema';
import { settingsSchema } from './settings/schema';

const pagesOf = (ids: readonly string[]): DocumentRef[] =>
  ids.map((id) => ({ id, file: `src/content/pages/${id}.yaml` }));
const settingsOf = (ids: readonly string[]): DocumentRef[] =>
  ids.map((id) => ({ id, file: `src/content/settings/${id}.yaml` }));
const allSettings = [
  ...REQUIRED_SETTINGS_DOCUMENTS,
  ...OPTIONAL_SETTINGS_DOCUMENTS,
];

describe('the fixed lists', () => {
  it('name every page the pages schema has', () => {
    const image = () => z.string();
    expect([...PAGE_DOCUMENTS].sort()).toEqual(
      Object.keys(pageSchemas(image)).sort(),
    );
  });

  it('name every settings group the settings schema has', () => {
    const kinds = settingsSchema().options.map((o) => o.shape.kind.value);
    expect([...allSettings].sort()).toEqual([...kinds].sort());
  });

  it('keep analytics as the only optional settings group', () => {
    expect([...OPTIONAL_SETTINGS_DOCUMENTS]).toEqual(['analytics']);
  });
});

describe('checkFixedSet', () => {
  it('passes the normal set of pages', () => {
    expect(
      checkFixedSet('pages', pagesOf(PAGE_DOCUMENTS), PAGE_DOCUMENTS),
    ).toBeUndefined();
  });

  it('passes the normal set of settings', () => {
    expect(
      checkFixedSet('settings', settingsOf(allSettings), allSettings),
    ).toBeUndefined();
  });

  it('passes settings without the optional analytics', () => {
    expect(
      checkFixedSet(
        'settings',
        settingsOf(REQUIRED_SETTINGS_DOCUMENTS),
        allSettings,
      ),
    ).toBeUndefined();
  });

  it('passes a collection with documents missing (the readers report those)', () => {
    expect(
      checkFixedSet('pages', pagesOf(['home']), PAGE_DOCUMENTS),
    ).toBeUndefined();
    expect(checkFixedSet('pages', [], PAGE_DOCUMENTS)).toBeUndefined();
  });

  it('refuses an extra page file, naming it, in both languages', () => {
    expect(
      checkFixedSet(
        'pages',
        pagesOf([...PAGE_DOCUMENTS, 'extra']),
        PAGE_DOCUMENTS,
      ),
    ).toBe(
      [
        'Archivo no permitido en la colección "pages":',
        '  src/content/pages/extra.yaml',
        'Solo existen estos documentos: about, collection, contacts, home, info, not-found, product, search. Borre el archivo (o los archivos) de arriba.',
        '',
        'Not allowed in the "pages" collection:',
        '  src/content/pages/extra.yaml',
        'Only these documents exist: about, collection, contacts, home, info, not-found, product, search. Delete the file(s) above.',
      ].join('\n'),
    );
  });

  it('refuses an extra settings file', () => {
    const message = checkFixedSet(
      'settings',
      settingsOf([...allSettings, 'extra']),
      allSettings,
    );
    expect(message).toContain('en la colección "settings"');
    expect(message).toContain('in the "settings" collection');
    expect(message?.match(/src\/content\/settings\/extra\.yaml/g)).toHaveLength(
      2,
    );
    expect(message).toContain('analytics, announcement, cart');
  });

  it('names every stray file, and no allowed one', () => {
    const message = checkFixedSet(
      'pages',
      [
        ...pagesOf(['home']),
        { id: 'blog', file: 'src/content/pages/blog.json' },
        { id: 'faq', file: 'src/content/pages/faq.yml' },
      ],
      PAGE_DOCUMENTS,
    );
    expect(message?.match(/src\/content\/pages\/blog\.json/g)).toHaveLength(2);
    expect(message?.match(/src\/content\/pages\/faq\.yml/g)).toHaveLength(2);
    expect(message).not.toContain('pages/home.yaml');
  });

  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
    'refuses a document named %s',
    (id) => {
      expect(checkFixedSet('pages', pagesOf([id]), PAGE_DOCUMENTS)).toContain(
        `src/content/pages/${id}.yaml`,
      );
    },
  );

  it('is case sensitive and exact: a near miss of a page name is refused', () => {
    for (const id of ['Home', 'home2', 'hom', 'not_found'])
      expect(checkFixedSet('pages', pagesOf([id]), PAGE_DOCUMENTS)).toContain(
        `src/content/pages/${id}.yaml`,
      );
  });
});

describe('checkStore', () => {
  const store = (
    entries: { id: string; filePath?: string }[],
  ): Parameters<typeof checkStore>[0] =>
    ({ store: { values: () => entries } }) as never;
  const options = {
    collection: 'pages',
    folder: 'src/content/pages',
    allowed: PAGE_DOCUMENTS,
  };

  it('passes the normal set', () => {
    expect(() =>
      checkStore(store(PAGE_DOCUMENTS.map((id) => ({ id }))), options),
    ).not.toThrow();
  });

  it('names the file an entry came from', () => {
    expect(() =>
      checkStore(
        store([{ id: 'extra', filePath: 'src/content/pages/extra.json' }]),
        options,
      ),
    ).toThrow(/ {2}src\/content\/pages\/extra\.json\n/);
  });

  it('shows the folder and file name of an absolute path, backslashes or slashes', () => {
    expect(() =>
      checkStore(
        store([
          {
            id: 'extra',
            filePath: 'C:\\site\\src\\content\\pages\\extra.yaml',
          },
        ]),
        options,
      ),
    ).toThrow(/ {2}src\/content\/pages\/extra\.yaml\n/);
  });

  it('shows a POSIX absolute path the same way', () => {
    expect(() =>
      checkStore(
        store([{ id: 'extra', filePath: '/site/src/content/pages/extra.yml' }]),
        options,
      ),
    ).toThrow(/ {2}src\/content\/pages\/extra\.yml\n/);
  });

  it('falls back to the id when an entry has no path', () => {
    expect(() => checkStore(store([{ id: 'extra' }]), options)).toThrow(
      / {2}src\/content\/pages\/extra\n/,
    );
  });
});

describe('withFixedSet', () => {
  const options = {
    collection: 'pages',
    folder: 'src/content/pages',
    allowed: PAGE_DOCUMENTS,
  };
  const contextWith = (ids: string[]) => ({
    store: { values: () => ids.map((id) => ({ id })) },
  });
  type ParseData = (entry: {
    id: string;
    data: unknown;
    filePath?: string;
  }) => Promise<unknown>;

  it('runs the wrapped loader first, then the check, keeping the loader properties', async () => {
    const calls: string[] = [];
    const load = vi.fn(async () => {
      calls.push('load');
    });
    const wrapped = withFixedSet(
      { name: 'glob', load, extra: 1 } as never as Loader,
      options,
    );
    expect((wrapped as never as { extra: number }).extra).toBe(1);
    await wrapped.load(contextWith(['home']) as never);
    expect(calls).toEqual(['load']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('fails the load when the store holds a document outside the set', async () => {
    const load = vi.fn();
    const wrapped = withFixedSet(
      { name: 'glob', load } as never as Loader,
      options,
    );
    await expect(
      wrapped.load(contextWith(['home', 'extra']) as never),
    ).rejects.toThrow(/Not allowed in the "pages" collection/);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('refuses a stray entry before its data is parsed', async () => {
    const parseData = vi.fn<ParseData>(async (e) => e.data);
    const wrapped = withFixedSet(
      {
        name: 'glob',
        load: async (context: { parseData: ParseData }) => {
          await context.parseData({ id: 'home', data: { a: 1 } });
          await context.parseData({
            id: 'extra',
            data: { foo: 'bar' },
            filePath: 'src/content/pages/extra.yaml',
          });
        },
      } as never as Loader,
      options,
    );
    await expect(
      wrapped.load({ ...contextWith([]), parseData } as never),
    ).rejects.toThrow(/ {2}src\/content\/pages\/extra\.yaml\n/);
    expect(parseData).toHaveBeenCalledTimes(1);
    expect(parseData).toHaveBeenCalledWith({ id: 'home', data: { a: 1 } });
  });

  it('hands an allowed entry to the real parser and returns its result', async () => {
    const parseData = vi.fn<ParseData>(async () => ({ parsed: true }));
    let result: unknown;
    const wrapped = withFixedSet(
      {
        name: 'glob',
        load: async (context: { parseData: ParseData }) => {
          result = await context.parseData({ id: 'home', data: {} });
        },
      } as never as Loader,
      options,
    );
    await wrapped.load({ ...contextWith(['home']), parseData } as never);
    expect(result).toEqual({ parsed: true });
  });

  it('checks the store again after the load', async () => {
    const wrapped = withFixedSet(
      { name: 'glob', load: async () => {} } as never as Loader,
      options,
    );
    await expect(wrapped.load(contextWith(['stale']) as never)).rejects.toThrow(
      /Not allowed in the "pages" collection/,
    );
  });

  it('leaves a loader without load() untouched', () => {
    const stub = { name: 'stub' } as never;
    expect(withFixedSet(stub, options)).toBe(stub);
  });
});
