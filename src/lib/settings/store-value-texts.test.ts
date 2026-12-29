import { describe, expect, it, vi } from 'vitest';
import { assertStoreValuesSet, unsetValueProblem } from './store-value-texts';

const FILE = 'src/content/pages/home.yaml';
const ANSWER = 'sections.0.items.0.answer';

const data = () => ({
  sections: [{ items: [{ answer: 'Desde {threshold}, {surcharge}% más' }] }],
  chip: 'Desde {threshold}',
  title: 'Sin valores',
});

const es = (token: string, fields: string, setting: string) =>
  `se usa ${token} en ${fields}, pero "${setting}" está vacío. Quita ${token} o escribe el valor.`;
const en = (token: string, fields: string, setting: string) =>
  `${token} is used in ${fields}, but "${setting}" is empty. Remove ${token} or enter the value.`;

type Values = readonly [token: string, fields: string, setting: string];

const THRESHOLD: Values = [
  '{threshold}',
  `"${ANSWER}", "chip"`,
  'Envío gratis desde',
];
const SURCHARGE: Values = [
  '{surcharge}',
  `"${ANSWER}"`,
  'Recargo con tarjeta (%)',
];

const problem = (...values: Values[]) =>
  `pages/home: ${values.map((value) => es(...value)).join(' ')} / pages/home: ${values.map((value) => en(...value)).join(' ')}`;

describe('unsetValueProblem', () => {
  it.each([
    ['both set', { freeShippingThreshold: 30, cardSurchargePct: 6 }, undefined],
    ['both 0', { freeShippingThreshold: 0, cardSurchargePct: 0 }, undefined],
    ['no free shipping', { cardSurchargePct: 6 }, problem(THRESHOLD)],
    ['no surcharge', { freeShippingThreshold: 30 }, problem(SURCHARGE)],
    ['neither', {}, problem(THRESHOLD, SURCHARGE)],
  ])('with %s', (_, store, expected) => {
    expect(unsetValueProblem(FILE, data(), store)).toBe(expected);
  });

  it.each([
    ['src/content/pages/collection.yaml', 'freeShippingBadge'],
    ['src/content/pages/product.yaml', 'freeShippingBadge'],
    ['src/content/settings/cart.yaml', 'emptyLine2'],
    ['src/content/settings/whatsapp.yaml', 'shippingFreeNote'],
  ])('lets %s keep naming it in %s, which is then not drawn', (file, field) => {
    expect(
      unsetValueProblem(file, { [field]: '{threshold}' }, {}),
    ).toBeUndefined();
    expect(unsetValueProblem(file, { other: '{threshold}' }, {})).toContain(
      '"other"',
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
      problem(THRESHOLD, SURCHARGE),
    );
  });

  it('leaves a missing store file to its own reader', async () => {
    await expect(
      assertStoreValuesSet(FILE, data(), async () => undefined),
    ).resolves.toBeUndefined();
  });
});
