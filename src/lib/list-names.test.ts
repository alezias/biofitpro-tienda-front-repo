import { z } from 'astro/zod';
import { expect, it } from 'vitest';
import { pagesSchema } from './pages/schema';
import { settingsSchema } from './settings/schema';

interface Node {
  title?: string;
  properties?: Record<string, Node>;
  items?: Node;
  oneOf?: Node[];
  anyOf?: Node[];
}

/** The path and the item's name of every list, but not of a list of several kinds, whose kinds are named. */
function listsOf(node: Node, path: string): [string, string | undefined][] {
  const { items, properties = {}, oneOf = [], anyOf = [] } = node;
  return [
    ...(items && !items.oneOf
      ? [[path, items.title] as [string, string | undefined]]
      : []),
    ...(items ? listsOf(items, path) : []),
    ...Object.entries(properties).flatMap(([key, field]) =>
      listsOf(field, `${path}.${key}`),
    ),
    ...[...oneOf, ...anyOf].flatMap((branch) => listsOf(branch, path)),
  ];
}

const lists = (language: 'es' | 'en') =>
  [pagesSchema(() => z.string(), language), settingsSchema(language)].flatMap(
    (schema) =>
      listsOf(
        z.toJSONSchema(schema, { io: 'input', reused: 'inline' }) as Node,
        '',
      ),
  );

it('names the item of every page and settings list for the add button of the CMS', () => {
  const found = lists('es');
  expect(found.length).toBeGreaterThan(10);
  expect(found.filter(([, name]) => !name)).toEqual([]);
});

it.each([
  ['es', ['Enlace', 'Término', 'Párrafo', 'Valor', 'Opción', 'Garantía']],
  ['en', ['Link', 'Term', 'Paragraph', 'Value', 'Option', 'Assurance']],
] as const)(
  'names the items that have no label of their own, in %s',
  (language, names) => {
    const given = lists(language).map(([, name]) => name);
    expect(given).toEqual(expect.arrayContaining([...names]));
  },
);
