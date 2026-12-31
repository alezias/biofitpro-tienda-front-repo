import { readFileSync } from 'node:fs';
import { z } from 'astro/zod';
import { expect, it } from 'vitest';
import { catalogSchemas } from './commerce/schema';
import { pagesSchema } from './pages/schema';
import { settingsSchema } from './settings/schema';

interface Node {
  title?: string;
  properties?: Record<string, Node>;
  required?: string[];
  items?: Node;
  oneOf?: Node[];
  anyOf?: Node[];
}

interface Field {
  /** As a key of `uiHints`: `products.variants[].id`. */
  path: string;
  title: string;
  required: boolean;
}

/** Every field of a schema, with the path a hint of the CMS names it by. */
function fieldsOf(node: Node, path: string): Field[] {
  const {
    items,
    properties = {},
    required = [],
    oneOf = [],
    anyOf = [],
  } = node;
  return [
    ...(items ? fieldsOf(items, `${path}[]`) : []),
    ...Object.entries(properties).flatMap(([key, field]) => [
      {
        path: `${path}.${key}`,
        title: field.title ?? '',
        required: required.includes(key),
      },
      ...fieldsOf(field, `${path}.${key}`),
    ]),
    ...[...oneOf, ...anyOf].flatMap((branch) => fieldsOf(branch, path)),
  ];
}

function readForms(): { fields: Field[]; hidden: string[] } {
  const { product, category } = catalogSchemas({
    imageSrc: z.string(),
    categoryRef: z.string(),
    priceSource: 'variants',
    language: 'es',
  });
  const schemas = {
    products: product,
    categories: category,
    pages: pagesSchema(() => z.string(), 'es'),
    settings: settingsSchema('es'),
  };
  const { uiHints } = JSON.parse(readFileSync('anangke.json', 'utf8')) as {
    uiHints: Record<string, { hidden?: boolean }>;
  };
  return {
    fields: Object.entries(schemas).flatMap(([name, schema]) =>
      fieldsOf(
        z.toJSONSchema(schema, { io: 'input', reused: 'inline' }) as Node,
        name,
      ),
    ),
    hidden: Object.keys(uiHints).filter((key) => uiHints[key]?.hidden),
  };
}

it('names a field that exists in every hint that hides one', () => {
  const { fields, hidden } = readForms();
  const paths = new Set(fields.map((field) => field.path));
  expect(hidden.length).toBeGreaterThan(40);
  expect(hidden.filter((path) => !paths.has(path))).toEqual([]);
});

it('keeps the names that only screen readers read out of the forms', () => {
  const { fields, hidden } = readForms();
  const accessible = fields.filter((f) => f.title.startsWith('Accesible'));
  expect(accessible.length).toBeGreaterThan(20);
  expect(
    accessible
      .map((field) => field.path)
      .filter(
        (path) => !hidden.some((key) => `${path}.`.startsWith(`${key}.`)),
      ),
  ).toEqual([]);
});

it('hides no field an editor must fill in on a new product, category or list item', () => {
  const { fields, hidden } = readForms();
  const blocking = fields.filter(
    ({ path, required }) =>
      required &&
      hidden.includes(path) &&
      (/^(products|categories)\./.test(path) || path.includes('[]')),
  );
  expect(blocking).toEqual([]);
});
