import { readFileSync } from 'node:fs';
import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import type { SkuSettings } from '../commerce/sku';
import { type FieldText, labeler } from '../content-text';
import {
  documentRows,
  renderContentModel,
  spliceTables,
  tableOf,
  type UiHints,
} from './tables';

const { uiHints } = JSON.parse(readFileSync('anangke.json', 'utf8')) as {
  uiHints: UiHints;
};
const sku = JSON.parse(
  readFileSync('src/data/settings/sku.json', 'utf8'),
) as SkuSettings;

const field = (label: string, help: string): FieldText => ({
  es: [label, help],
  en: help,
});

type Labeled = ReturnType<typeof labeler>;

/** The rows of a small document, as [key, type, required, default, Spanish label]. */
function summary(
  build: (t: Labeled) => z.ZodType,
  skip: readonly string[] = [],
) {
  return documentRows(build(labeler('es')), build(labeler('en')), {
    collection: 'products',
    skip,
  }).map((row) => [row.key, row.type, row.required, row.fallback, row.label]);
}

describe('the generated tables of docs/content-model.md', () => {
  it('keeps the tables of docs/content-model.md up to date', () => {
    const doc = readFileSync('docs/content-model.md', 'utf8');
    expect(
      spliceTables(doc, renderContentModel(uiHints, sku)),
      'docs/content-model.md is out of date: run npm run content-model',
    ).toBe(doc);
  });

  it('takes the label from the Spanish schema and the help from the English one', () => {
    const rows = documentRows(
      z.object({
        title: labeler('es')(
          z.string().min(1),
          field('Nombre', 'Name, as printed.'),
        ),
      }),
      z.object({
        title: labeler('en')(
          z.string().min(1),
          field('Nombre', 'Name, as printed.'),
        ),
      }),
      { collection: 'products' },
    );
    expect(rows.map((row) => [row.label, row.help])).toEqual([
      ['Nombre', 'Name, as printed.'],
    ]);
  });

  it('gives each field its type, requirement, default and label', () => {
    const rows = summary((t) =>
      z.object({
        title: t(z.string().min(1), field('Nombre', 'Name.')),
        count: t(z.int().min(1).max(5).default(2), field('Cantidad', 'Count.')),
        flag: t(z.boolean().default(true), field('Oculto', 'Hidden switch.')),
        kind: t(z.enum(['a', 'b']), field('Tipo', 'Kind.')),
        rank: t(z.number().min(0), field('Rango', 'Rank.')),
        top: t(z.number().max(3).optional(), field('Tope', 'Top.')),
        tags: t(
          z
            .array(t(z.string(), field('Etiqueta', 'Tag.')))
            .min(1)
            .max(3),
          field('Etiquetas', 'Tags.'),
        ),
        note: t(z.string().default(''), field('Nota', 'Note.')),
        price: t(
          z.object({ amount: z.number(), currency: z.string() }),
          field('Precio', 'Price.'),
        ),
        link: t(
          z.object({
            label: z.string().min(1),
            href: z.string().min(1),
          }),
          field('Enlace', 'A link.'),
        ),
        box: t(
          z.object({ inner: z.string().min(1) }).default({ inner: 'x' }),
          field('Caja', 'A box.'),
        ),
      }),
    );
    expect(rows).toEqual([
      ['title', 'text', true, '', 'Nombre'],
      ['count', 'integer 1 to 5', false, '`2`', 'Cantidad'],
      ['flag', 'yes/no', false, 'yes', 'Oculto'],
      ['kind', 'choice: a, b', true, '', 'Tipo'],
      ['rank', 'number ≥ 0', true, '', 'Rango'],
      ['top', 'number ≤ 3', false, '', 'Tope'],
      [
        'tags',
        'list of text (1 to 3)',
        true,
        '',
        'Etiquetas (each one: Etiqueta)',
      ],
      ['tags[]', 'text', false, '', 'Etiqueta'],
      ['note', 'text', false, '`""`', 'Nota'],
      ['price', 'money', true, '', 'Precio'],
      ['link', 'link', true, '', 'Enlace'],
      ['box', 'group', false, '', 'Caja'],
      ['box.inner', 'text', true, '', ''],
    ]);
  });

  it('lists a list of sections once for the keys all of them share', () => {
    const section = (t: Labeled, type: 'hero' | 'faq') =>
      t(
        z.object({
          type: z.literal(type),
          hidden: z.boolean().default(false),
          eyebrow: t(z.string().min(1), field('Antetítulo', 'Small line.')),
        }),
        field(type === 'hero' ? 'Portada' : 'Preguntas', `The ${type}.`),
      );
    const rows = summary((t) =>
      z.object({
        sections: t(
          z.array(
            z.discriminatedUnion('type', [
              section(t, 'hero'),
              section(t, 'faq'),
            ]),
          ),
          field('Secciones', 'The sections.'),
        ),
      }),
    );
    expect(rows).toEqual([
      ['sections', 'list of section', true, '', 'Secciones'],
      ['sections[].type', 'choice', true, '', ''],
      ['sections[].hidden', 'yes/no', false, 'no', ''],
      ['hero', 'group', false, '', 'Portada'],
      ['hero.eyebrow', 'text', true, '', 'Antetítulo'],
      ['faq', 'group', false, '', 'Preguntas'],
      ['faq.eyebrow', 'text', true, '', 'Antetítulo'],
    ]);
  });

  it('marks a field hidden by a hint on it or on the group it is in', () => {
    const build = (t: Labeled) =>
      z.object({
        aria: t(
          z.object({ logo: t(z.string().min(1), field('Logo', 'Logo.')) }),
          field('Accesible', 'Names.'),
        ),
        skip: t(z.string().min(1), field('Saltar', 'Skip.')),
      });
    const rows = documentRows(build(labeler('es')), build(labeler('en')), {
      collection: 'settings',
      hidden: { 'settings.aria': { hidden: true } },
    });
    expect(rows.map((row) => [row.key, row.hidden])).toEqual([
      ['aria', true],
      ['aria.logo', true],
      ['skip', false],
    ]);
  });

  it('leaves out the top-level keys a document skips', () => {
    const build = (t: Labeled) =>
      z.object({
        kind: z.literal('store'),
        name: t(z.string().min(1), field('Nombre', 'Name.')),
      });
    expect(summary(build, ['kind']).map(([key]) => key)).toEqual(['name']);
  });

  it('escapes a pipe and writes angle brackets out in a cell', () => {
    const table = tableOf([
      {
        key: 'sku',
        hint: 'sku',
        type: 'text',
        required: false,
        fallback: '',
        hidden: false,
        help: 'A|B <PREFIX>',
        label: '',
      },
    ]);
    expect(table.split('\n')[2]).toBe(
      '| `sku` | text | – |  |  | A\\|B &lt;PREFIX&gt; | – |',
    );
  });
});

describe('tableOf', () => {
  it('escapes a backslash and a pipe, so a text with both stays in its cell', () => {
    const table = tableOf([
      {
        key: 'value',
        hint: 'value',
        type: 'text',
        required: true,
        fallback: '',
        hidden: false,
        help: String.raw`a \| b`,
        label: 'V',
      },
    ]);
    expect(table).toContain(String.raw`| a \\\| b | V |`);
  });
});

describe('spliceTables', () => {
  it('writes each table between its marks, and writes it again unchanged', () => {
    const doc =
      'intro\n<!-- content-model:a -->\n<!-- /content-model:a -->\noutro\n';
    const once = spliceTables(doc, new Map([['a', '| one |']]));
    expect(once).toBe(
      'intro\n<!-- content-model:a -->\n\n| one |\n\n<!-- /content-model:a -->\noutro\n',
    );
    expect(spliceTables(once, new Map([['a', '| one |']]))).toBe(once);
  });

  it('says where a table without a mark must go', () => {
    expect(() => spliceTables('no marks here', new Map([['a', '|']]))).toThrow(
      'docs/content-model.md has no place for the table a: add <!-- content-model:a --> and <!-- /content-model:a --> where it goes',
    );
  });
});

describe.each([
  ['an integer with no bound', z.int(), 'integer'],
  ['a number with a bound of its own', z.number().max(9), 'number ≤ 9'],
  ['a text', z.string(), 'text'],
])('the type of %s', (_, schema, type) => {
  it(`is ${type}`, () => {
    const rows = summary((t) =>
      z.object({ value: t(schema, field('V', 'Value.')) }),
    );
    expect(rows[0]?.[1]).toBe(type);
  });
});
