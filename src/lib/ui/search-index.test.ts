import { describe, expect, it, vi } from 'vitest';
import type { SearchEntry } from '../catalog/search';
import {
  createIndexLoader,
  isSearchEntry,
  parseIndex,
  sharedIndexLoader,
} from './search-index';

const makeEntry = (
  title: string,
  over: Partial<SearchEntry> = {},
): SearchEntry => ({
  handle: title.toLowerCase().replace(/ /g, '-'),
  title,
  brand: null,
  categories: [],
  tags: [],
  price: '$10.00',
  priceIsFrom: false,
  url: `/producto/${title.toLowerCase().replace(/ /g, '-')}/`,
  image: null,
  ...over,
});

/** Nine products that match "whey", numbered in catalog order. */
const wheys = (count = 9): SearchEntry[] =>
  Array.from({ length: count }, (_, i) => makeEntry(`Whey ${i + 1}`));

const fakeFetch = (entries: SearchEntry[] = wheys(9)) =>
  vi.fn<typeof fetch>(
    async () =>
      ({ ok: true, json: async () => ({ entries }) }) as unknown as Response,
  );

describe('isSearchEntry and parseIndex', () => {
  it('accepts an entry with every field right', () => {
    expect(isSearchEntry(makeEntry('Whey'))).toBe(true);
    expect(
      isSearchEntry(
        makeEntry('Whey', {
          brand: 'Marca',
          image: '/a.webp',
          categories: ['A'],
          tags: ['b'],
          priceIsFrom: true,
        }),
      ),
    ).toBe(true);
  });

  it.each([
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
    ['no handle', { handle: undefined }],
    ['a numeric handle', { handle: 1 }],
    ['a numeric title', { title: 1 }],
    ['a numeric brand', { brand: 1 }],
    ['an undefined brand', { brand: undefined }],
    ['categories that are not a list', { categories: 'a' }],
    ['categories with a number', { categories: ['a', 1] }],
    ['tags that are not a list', { tags: 'a' }],
    ['tags with a number', { tags: [1] }],
    ['a numeric price', { price: 10 }],
    ['priceIsFrom as text', { priceIsFrom: 'true' }],
    ['a numeric url', { url: 1 }],
    ['an absolute url', { url: 'https://example.com/' }],
    ['a script url', { url: 'javascript:alert(1)' }],
    ['a protocol-relative url', { url: '//example.com/x' }],
    ['a relative url', { url: 'producto/x/' }],
    ['a numeric image', { image: 1 }],
    ['an undefined image', { image: undefined }],
  ])('rejects %s', (_name, over) => {
    const value = isRecordLike(over) ? { ...makeEntry('Whey'), ...over } : over;
    expect(isSearchEntry(value)).toBe(false);
  });

  it('keeps the entries that are right and drops the others', () => {
    const good = makeEntry('Whey');
    expect(parseIndex({ entries: [good, { title: 1 }, null, good] })).toEqual([
      good,
      good,
    ]);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['no entries', {}],
    ['entries that is not a list', { entries: 'x' }],
    ['entries as an object', { entries: {} }],
  ])('gives null for %s', (_name, value) => {
    expect(parseIndex(value)).toBeNull();
  });

  it('gives an empty list for an index without entries', () => {
    expect(parseIndex({ entries: [] })).toEqual([]);
  });
});

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

describe('createIndexLoader', () => {
  const okResponse = (body: unknown): Response =>
    ({ ok: true, json: async () => body }) as unknown as Response;

  it('fetches the url once and gives the prepared index every time', async () => {
    const fetchFn = vi.fn(async () => okResponse({ entries: wheys(2) }));
    const load = createIndexLoader('/search-index.json', fetchFn);
    const [first, second] = await Promise.all([load(), load()]);
    const third = await load();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/search-index.json');
    expect(first).toBe(second);
    expect(third).toBe(first);
    expect(first?.map((item) => item.entry.title)).toEqual([
      'Whey 1',
      'Whey 2',
    ]);
    expect(first?.[0]?.title).toBe('whey 1');
  });

  it('gives null for a failed answer and asks again on the next call', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce({ ok: false } as Response)
      .mockResolvedValueOnce(okResponse({ entries: wheys(1) }));
    const load = createIndexLoader('/i.json', fetchFn);
    expect(await load()).toBeNull();
    expect((await load())?.length).toBe(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('gives null for a failed answer even when its body is a valid index', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue({
      ok: false,
      json: async () => ({ entries: wheys(1) }),
    } as unknown as Response);
    const load = createIndexLoader('/i.json', fetchFn);
    expect(await load()).toBeNull();
  });

  it('gives null when the request throws, and when the body is not JSON or not an index', async () => {
    const throwing = createIndexLoader('/i.json', async () => {
      throw new Error('offline');
    });
    expect(await throwing()).toBeNull();
    const badJson = createIndexLoader(
      '/i.json',
      async () =>
        ({
          ok: true,
          json: async () => {
            throw new Error('bad json');
          },
        }) as unknown as Response,
    );
    expect(await badJson()).toBeNull();
    const notAnIndex = createIndexLoader('/i.json', async () =>
      okResponse({ nope: true }),
    );
    expect(await notAnIndex()).toBeNull();
  });

  it('uses the global fetch when none is given', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    const stub = vi.fn(async () => okResponse({ entries: wheys(1) }));
    Object.defineProperty(globalThis, 'fetch', {
      value: stub,
      configurable: true,
      writable: true,
    });
    try {
      expect((await createIndexLoader('/real.json')())?.length).toBe(1);
      expect(stub).toHaveBeenCalledWith('/real.json');
    } finally {
      if (original) Object.defineProperty(globalThis, 'fetch', original);
    }
  });
});

describe('sharedIndexLoader', () => {
  it('gives the same loader for the same address and fetch, and fetches once', async () => {
    const fetchFn = fakeFetch();
    const first = sharedIndexLoader('/shared-a.json', fetchFn);
    const second = sharedIndexLoader('/shared-a.json', fetchFn);
    expect(second).toBe(first);
    const [a, b] = await Promise.all([first(), second()]);
    expect(a).toBe(b);
    expect(a).toHaveLength(9);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/shared-a.json');
  });

  it('gives another loader for another address', async () => {
    const fetchFn = fakeFetch();
    const first = sharedIndexLoader('/shared-b.json', fetchFn);
    const other = sharedIndexLoader('/shared-c.json', fetchFn);
    expect(other).not.toBe(first);
    await first();
    await other();
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn).toHaveBeenNthCalledWith(1, '/shared-b.json');
    expect(fetchFn).toHaveBeenNthCalledWith(2, '/shared-c.json');
  });

  it('gives a fresh loader when the fetch is another one', async () => {
    const one = fakeFetch();
    const two = fakeFetch();
    const first = sharedIndexLoader('/shared-d.json', one);
    const second = sharedIndexLoader('/shared-d.json', two);
    expect(second).not.toBe(first);
    await second();
    expect(one).not.toHaveBeenCalled();
    expect(two).toHaveBeenCalledTimes(1);
  });

  it('does not keep a failed load', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce({ ok: false } as Response)
      .mockResolvedValue({
        ok: true,
        json: async () => ({ entries: wheys() }),
      } as unknown as Response);
    const load = sharedIndexLoader('/shared-e.json', fetchFn);
    expect(await load()).toBeNull();
    expect(await sharedIndexLoader('/shared-e.json', fetchFn)()).toHaveLength(
      9,
    );
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('uses the global fetch by default', async () => {
    const fetchFn = fakeFetch([makeEntry('Whey')]);
    vi.stubGlobal('fetch', fetchFn);
    const loaded = await sharedIndexLoader('/shared-f.json')();
    expect(loaded).toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledWith('/shared-f.json');
    expect(sharedIndexLoader('/shared-f.json')).toBe(
      sharedIndexLoader('/shared-f.json', fetchFn),
    );
  });
});
