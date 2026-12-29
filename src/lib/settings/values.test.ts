import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { fillStore, type StoreValues, storeValues } from './values';

const makeValues = (): StoreValues => ({
  store: 'BioFitPro',
  city: 'Quito, Ecuador',
  threshold: '$30',
  surcharge: '6',
});

describe('storeValues', () => {
  it('formats a whole-dollar threshold without cents and the surcharge as a bare number', () => {
    expect(
      storeValues(
        { name: 'BioFitPro' },
        {
          city: 'Quito, Ecuador',
          freeShippingThreshold: 30,
          cardSurchargePct: 6,
        },
      ),
    ).toEqual({
      store: 'BioFitPro',
      city: 'Quito, Ecuador',
      threshold: '$30',
      surcharge: '6',
    });
  });

  it('keeps the cents of a threshold that has them, and a decimal surcharge', () => {
    expect(
      storeValues(
        { name: 'Otra tienda' },
        { city: 'Cuenca', freeShippingThreshold: 29.9, cardSurchargePct: 4.5 },
      ),
    ).toEqual({
      store: 'Otra tienda',
      city: 'Cuenca',
      threshold: '$29.90',
      surcharge: '4.5',
    });
  });
});

describe('storeValues with a value unset or 0', () => {
  const site = { name: 'Tienda' };

  it.each([
    ['neither', {}, {}],
    ['no surcharge', { freeShippingThreshold: 30 }, { threshold: '$30' }],
    ['no free shipping', { cardSurchargePct: 6 }, { surcharge: '6' }],
    [
      'both 0',
      { freeShippingThreshold: 0, cardSurchargePct: 0 },
      { threshold: '$0', surcharge: '0' },
    ],
  ])('with %s', (_, amounts, expected) => {
    expect(storeValues(site, { city: 'Quito', ...amounts })).toStrictEqual({
      store: 'Tienda',
      city: 'Quito',
      ...expected,
    });
  });
});

describe('fillStore', () => {
  it('fills the four business placeholders, every time they occur', () => {
    expect(
      fillStore(
        'Envío gratis desde {threshold}. {store}: {surcharge}% con tarjeta. Desde {threshold}. En {city}, {city}.',
        makeValues(),
      ),
    ).toBe(
      'Envío gratis desde $30. BioFitPro: 6% con tarjeta. Desde $30. En Quito, Ecuador, Quito, Ecuador.',
    );
  });

  it('leaves other placeholders for a later fill', () => {
    expect(fillStore('Quitar {title} de {store}', makeValues())).toBe(
      'Quitar {title} de BioFitPro',
    );
  });

  it('fills extra placeholders too', () => {
    expect(
      fillStore('© {year} {store} EC.', makeValues(), { year: 2026 }),
    ).toBe('© 2026 BioFitPro EC.');
  });

  it('keeps the business values when an extra has the same name', () => {
    expect(
      fillStore('{store} {city} {threshold} {surcharge}', makeValues(), {
        store: 'X',
        city: 'W',
        threshold: 'Y',
        surcharge: 'Z',
      }),
    ).toBe('BioFitPro Quito, Ecuador $30 6');
  });

  it('returns text without placeholders as it is', () => {
    expect(fillStore('Marcas reconocidas', makeValues())).toBe(
      'Marcas reconocidas',
    );
  });
});

/** Escapes text for use inside a regular expression. */
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The literal spellings of the threshold and the surcharge that copy must not hold: "$30", "$30.00",
 * "6%" or "6 %". A longer number ("$300", "16%") is another value and passes.
 */
function literalValues(threshold: number, surcharge: number): RegExp {
  const dollars = escaped(`$${Math.trunc(threshold)}`);
  const cents = escaped(`.${threshold.toFixed(2).split('.')[1]}`);
  const percent = escaped(String(surcharge));
  return new RegExp(
    `${dollars}(?:${cents})?(?!\\d|\\.\\d)|(?<![\\d.,])${percent}\\s?%`,
  );
}

describe('literalValues', () => {
  it.each([
    'desde $30',
    'desde $30.',
    'desde $30.00',
    '(6% adicional)',
    '6 % adicional',
    'Envío $30, gratis',
  ])('finds the values in "%s"', (copy) => {
    expect(literalValues(30, 6).test(copy)).toBe(true);
  });

  it.each([
    'desde {threshold}',
    '({surcharge}% adicional)',
    'desde $300',
    'desde $30.50',
    'desde $3',
    '16% más',
    '1.6% más',
    '6 sabores',
  ])('lets "%s" pass', (copy) => {
    expect(literalValues(30, 6).test(copy)).toBe(false);
  });
});

describe('the page and settings copy', () => {
  const folder = (name: string) =>
    fileURLToPath(new URL(`../../content/${name}/`, import.meta.url));
  const files = ['pages', 'settings'].flatMap((name) =>
    readdirSync(folder(name))
      .filter((file) => file.endsWith('.yaml'))
      .map((file) => `${name}/${file}`),
  );
  const read = (file: string) =>
    readFileSync(
      fileURLToPath(new URL(`../../content/${file}`, import.meta.url)),
      'utf8',
    );

  it('reads the page files and the settings files', () => {
    expect(files).toContain('pages/home.yaml');
    expect(files).toContain('settings/cart.yaml');
  });

  it.each(files.filter((file) => file !== 'settings/store.yaml'))(
    '%s names the threshold and the surcharge by placeholder, never by value',
    (file) => {
      const store = load(read('settings/store.yaml')) as {
        freeShippingThreshold: number;
        cardSurchargePct: number;
      };
      const pattern = literalValues(
        store.freeShippingThreshold,
        store.cardSurchargePct,
      );
      const lines = read(file)
        .split('\n')
        .filter((line) => pattern.test(line));
      expect(lines).toEqual([]);
    },
  );
});

describe('the message copy', () => {
  const read = (file: string) =>
    readFileSync(
      fileURLToPath(new URL(`../../content/${file}`, import.meta.url)),
      'utf8',
    );
  const name = (load(read('settings/site.yaml')) as { name: string }).name;
  /** The lines of a file that set one of these keys. */
  const linesOf = (file: string, keys: string[]) =>
    read(file)
      .split('\n')
      .filter((line) =>
        keys.some((key) => line.trimStart().startsWith(`${key}:`)),
      );

  const messages: Array<[string, string[]]> = [
    [
      'settings/whatsapp.yaml',
      [
        'header',
        'orderStatusTemplate',
        'greetingTemplate',
        'contactTemplate',
        'contactTemplateNoName',
        'offersTemplate',
      ],
    ],
    ['pages/home.yaml', ['askMessage']],
    ['pages/contacts.yaml', ['prefill']],
  ];

  it.each(messages)(
    '%s greets with {store} and never with the store name typed out',
    (file, keys) => {
      const lines = linesOf(file, keys);
      expect(lines).toHaveLength(keys.length);
      for (const line of lines) {
        expect(line).toContain('{store}');
        expect(line).not.toContain(name);
      }
    },
  );
});
