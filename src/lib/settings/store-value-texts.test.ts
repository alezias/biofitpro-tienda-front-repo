import { describe, expect, it, vi } from 'vitest';
import { assertStoreValuesSet, unsetValueProblems } from './store-value-texts';

const FILE = 'src/content/pages/home.yaml';

const data = () => ({
  sections: [{ items: [{ answer: 'Desde {threshold}, {surcharge}% más' }] }],
  title: 'Sin valores',
});

const problem = (token: string, setting: string) =>
  `${FILE}: el campo "sections.0.items.0.answer" usa ${token}, pero "${setting}" no tiene valor en src/content/settings/store.yaml. Quita ${token} del texto o escribe el valor. / ${FILE}: the field "sections.0.items.0.answer" uses ${token}, but "${setting}" is not set in src/content/settings/store.yaml. Remove ${token} from the text or set the value.`;

describe('unsetValueProblems', () => {
  it.each([
    ['both set', { freeShippingThreshold: 30, cardSurchargePct: 6 }, []],
    ['both 0', { freeShippingThreshold: 0, cardSurchargePct: 0 }, []],
    [
      'no free shipping',
      { cardSurchargePct: 6 },
      [problem('{threshold}', 'freeShippingThreshold')],
    ],
    [
      'no surcharge',
      { freeShippingThreshold: 30 },
      [problem('{surcharge}', 'cardSurchargePct')],
    ],
    [
      'neither',
      {},
      [
        problem('{threshold}', 'freeShippingThreshold'),
        problem('{surcharge}', 'cardSurchargePct'),
      ],
    ],
  ])('with %s', (_, store, expected) => {
    expect(unsetValueProblems(FILE, data(), store)).toEqual(expected);
  });

  it.each([
    ['src/content/pages/collection.yaml', 'freeShippingBadge'],
    ['src/content/pages/product.yaml', 'freeShippingBadge'],
    ['src/content/settings/cart.yaml', 'emptyLine2'],
    ['src/content/settings/whatsapp.yaml', 'shippingFreeNote'],
  ])('lets %s keep naming it in %s, which is then not drawn', (file, field) => {
    expect(unsetValueProblems(file, { [field]: '{threshold}' }, {})).toEqual(
      [],
    );
    expect(unsetValueProblems(file, { other: '{threshold}' }, {})).toHaveLength(
      1,
    );
  });
});

describe('assertStoreValuesSet', () => {
  it('reads the store only for a file that names one of its values', async () => {
    const readStore = vi.fn(async () => ({}));
    await assertStoreValuesSet(
      FILE,
      { title: '{store}', n: 1, x: null },
      readStore,
    );
    expect(readStore).not.toHaveBeenCalled();
    await expect(assertStoreValuesSet(FILE, data(), readStore)).rejects.toThrow(
      `${problem('{threshold}', 'freeShippingThreshold')}\n${problem('{surcharge}', 'cardSurchargePct')}`,
    );
  });

  it('leaves a missing store file to its own reader', async () => {
    await expect(
      assertStoreValuesSet(FILE, data(), async () => undefined),
    ).resolves.toBeUndefined();
  });
});
