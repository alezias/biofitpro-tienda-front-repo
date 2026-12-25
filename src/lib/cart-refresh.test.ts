// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addLine, cartLines, clearCart, lastOrders, saveOrder } from './cart';
import {
  buildPriceList,
  checkLines,
  createCartRefresh,
  type ListedVariant,
  parsePriceList,
} from './cart-refresh';
import type { CartLine, Product } from './commerce/types';

const usd = (amount: number) => ({ amount, currency: 'USD' });

const line = (variantId = 'v1', changes: Partial<CartLine> = {}): CartLine => ({
  variantId,
  sku: 'SKU-1',
  productHandle: 'whey',
  title: 'Whey',
  variantTitle: 'Oreo',
  price: usd(20),
  quantity: 2,
  ...changes,
});

const entry = (changes: Partial<ListedVariant> = {}): ListedVariant => ({
  price: usd(20),
  available: true,
  title: 'Whey',
  variantTitle: 'Oreo',
  sku: 'SKU-1',
  ...changes,
});

const listOf = (entries: Record<string, ListedVariant>) =>
  new Map(Object.entries(entries));

const answer = (variants: unknown, status = 200) =>
  new Response(JSON.stringify({ variants }), { status });

const product = (changes: Partial<Product> = {}): Product => ({
  id: 'p1',
  handle: 'whey',
  title: 'Whey',
  sku: 'SKU-P',
  description: '',
  images: [{ src: '/whey.a1.webp', alt: 'Whey' }],
  price: usd(20),
  variants: [
    { id: 'v1', sku: 'SKU-1', title: 'Oreo', price: usd(20), available: false },
  ],
  tags: [],
  collectionHandles: [],
  size: '4 lb',
  ...changes,
});

beforeEach(() => {
  clearCart();
  lastOrders.set([]);
});
afterEach(() => vi.unstubAllGlobals());

describe('buildPriceList', () => {
  it('lists each variant by its id with its price, stock, names and photo', () => {
    expect(buildPriceList([product()])).toEqual({
      variants: {
        v1: entry({
          available: false,
          size: '4 lb',
          image: '/whey.a1.webp',
        }),
      },
    });
  });

  it('lists a product without variants under its product id, not for sale', () => {
    const bare = product({ variants: [], images: [], size: undefined });
    expect(buildPriceList([bare]).variants.p1).toEqual({
      price: usd(20),
      available: false,
      title: 'Whey',
      variantTitle: '',
      sku: 'SKU-P',
      size: undefined,
      image: undefined,
    });
  });

  it('stops the build when two variants share an id', () => {
    expect(() =>
      buildPriceList([product(), product({ title: 'Creatina' })]),
    ).toThrow(
      new Error('Two variants share the id "v1": "Whey" and "Creatina"'),
    );
  });
});

describe('parsePriceList', () => {
  it('reads the variants by id', () => {
    expect(parsePriceList({ variants: { v1: entry() } })).toEqual(
      listOf({ v1: entry() }),
    );
  });

  it.each([
    ['nothing', null],
    ['a list', []],
    ['no variants key', {}],
    ['no variant', { variants: {} }],
    ['variants as a list', { variants: [entry()] }],
    ['a price as text', { variants: { v1: { ...entry(), price: '20' } } }],
    ['no stock flag', { variants: { v1: { ...entry(), available: 'yes' } } }],
    ['one bad entry among good ones', { variants: { v1: entry(), v2: {} } }],
  ])('refuses %s', (_, value) => {
    expect(parsePriceList(value)).toBeUndefined();
  });
});

describe('checkLines', () => {
  it('leaves a cart that matches unchanged, with nothing to say', () => {
    const lines = [line()];
    expect(checkLines(lines, listOf({ v1: entry() }))).toEqual({
      lines,
      findings: [],
      changed: false,
    });
  });

  it('takes a new price and says so, keeping the quantity', () => {
    expect(
      checkLines([line()], listOf({ v1: entry({ price: usd(25) }) })),
    ).toEqual({
      lines: [line('v1', { price: usd(25) })],
      findings: [
        { kind: 'price', title: 'Whey', variantTitle: 'Oreo', price: usd(25) },
      ],
      changed: true,
    });
  });

  it('takes new names and a new photo without a word', () => {
    const stored = line('v1', { image: { src: '/old.webp', alt: 'Bote' } });
    const result = checkLines(
      [stored],
      listOf({
        v1: entry({ title: 'Whey Plus', size: '5 lb', image: '/new.webp' }),
      }),
    );
    expect(result).toEqual({
      lines: [
        line('v1', {
          title: 'Whey Plus',
          size: '5 lb',
          image: { src: '/new.webp', alt: 'Bote' },
        }),
      ],
      findings: [],
      changed: true,
    });
  });

  it('takes out a sold-out line under its current name and an unlisted one under its own', () => {
    const result = checkLines(
      [line('v1'), line('gone', { title: 'Viejo', variantTitle: 'Uva' })],
      listOf({ v1: entry({ available: false, title: 'Whey Plus' }) }),
    );
    expect(result).toEqual({
      lines: [],
      findings: [
        { kind: 'removed', title: 'Whey Plus', variantTitle: 'Oreo' },
        { kind: 'removed', title: 'Viejo', variantTitle: 'Uva' },
      ],
      changed: true,
    });
  });

  it.each(['__proto__', 'constructor', 'toString'])(
    'treats the stored id %s as unlisted',
    (id) => {
      expect(checkLines([line(id)], listOf({ v1: entry() })).lines).toEqual([]);
    },
  );
});

describe('createCartRefresh', () => {
  it('fetches the price list uncached and writes the new price', async () => {
    addLine(line());
    const fetcher = vi.fn(async () =>
      answer({ v1: entry({ price: usd(25) }) }),
    );
    const findings = await createCartRefresh(fetcher)();
    expect(fetcher).toHaveBeenCalledWith('/cart-prices.json', {
      cache: 'no-cache',
    });
    expect(findings).toHaveLength(1);
    expect(cartLines.get()).toEqual([line('v1', { price: usd(25) })]);
  });

  it('uses the global fetch by default', async () => {
    addLine(line());
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => answer({ v1: entry({ available: false }) })),
    );
    await createCartRefresh()();
    expect(cartLines.get()).toEqual([]);
  });

  it('asks for nothing with an empty cart', async () => {
    const fetcher = vi.fn(async () => answer({}));
    expect(await createCartRefresh(fetcher)()).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('does not write a cart that already matches', async () => {
    addLine(line());
    const before = cartLines.get();
    await createCartRefresh(async () => answer({ v1: entry() }))();
    expect(cartLines.get()).toBe(before);
  });

  it.each([
    ['a failed request', () => Promise.reject(new Error('offline'))],
    ['an error status', async () => answer({ other: entry() }, 500)],
    ['text that is not JSON', async () => new Response('<html>')],
    ['a list with no variants', async () => answer({})],
  ])('leaves the cart as it is after %s', async (_, fetcher) => {
    addLine(line());
    const before = cartLines.get();
    expect(await createCartRefresh(fetcher)()).toEqual([]);
    expect(cartLines.get()).toBe(before);
  });

  it('applies the answer to the cart as it is when it arrives', async () => {
    addLine(line());
    let respond: (response: Response) => void = () => {};
    const pending = createCartRefresh(
      () => new Promise<Response>((resolve) => (respond = resolve)),
    )();
    addLine(line('v1', { quantity: 3 }));
    respond(answer({ v1: entry({ price: usd(25) }) }));
    await pending;
    expect(cartLines.get()).toEqual([
      line('v1', { price: usd(25), quantity: 5 }),
    ]);
  });

  it('drops the answer of an older request', async () => {
    addLine(line());
    const responses: ((response: Response) => void)[] = [];
    const refresh = createCartRefresh(
      () => new Promise<Response>((resolve) => responses.push(resolve)),
    );
    const older = refresh();
    const newer = refresh();
    responses[1]?.(answer({ v1: entry() }));
    await newer;
    responses[0]?.(answer({ v1: entry({ available: false }) }));
    expect(await older).toEqual([]);
    expect(cartLines.get()).toEqual([line()]);
  });

  it('keeps the prices a saved order was sent with', async () => {
    saveOrder([line()], 'R1', Date.now());
    addLine(line());
    await createCartRefresh(async () =>
      answer({ v1: entry({ price: usd(25) }) }),
    )();
    expect(lastOrders.get()[0]?.lines).toEqual([line()]);
  });
});
