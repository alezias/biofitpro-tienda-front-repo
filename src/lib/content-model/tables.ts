/**
 * The field tables of docs/content-model.md, written from the schemas: one table per document (a catalog
 * file, a page, a settings group), with each field's key, type, whether it is required, its default, whether
 * the CMS hides it, its English help (the Explanation) and its Spanish label. The text around the tables
 * stays by hand. `npm run content-model` writes them, and a unit test fails while they are out of date.
 *
 * The tables read no environment variable and do not depend on the store that is built: the catalog is
 * described as the files of this repository are (src/content.config.ts), with the SKU settings the caller passes
 * in (src/data/settings/sku.json). The fields a registered catalog source adds (src/lib/commerce/sources.ts,
 * such as Shopify's price) are listed once, beside the catalog table.
 */
import { z } from 'astro/zod';
import { catalogSchemas } from '../commerce/schema';
import type { SkuSettings } from '../commerce/sku';
import { REMOTE_SOURCES } from '../commerce/sources';
import type { Language } from '../content-text';
import { infoSchema } from '../info/schema';
import { pageSchemas, pagesSchema } from '../pages/schema';
import type { CatalogRefs } from '../pages/schemas/sections';
import { sharedFields } from '../pages/shared';
import { settingsSchema } from '../settings/schema';

/** The value of a hint in anangke.json's `uiHints`: only `hidden` matters here. */
export type UiHints = Readonly<Record<string, { readonly hidden?: boolean }>>;

/** One row of a table: a field, or a group or a section type that holds fields. */
export interface FieldRow {
  /** The key as the document writes it: `hero.eyebrow`, `variants[].sku`. */
  key: string;
  /** The key a hint in anangke.json names it by: the section type left out (`sections[].eyebrow`). */
  hint: string;
  type: string;
  required: boolean;
  /** The default as the table writes it, in code quotes; empty when the field has none. */
  fallback: string;
  hidden: boolean;
  /** The English help. */
  help: string;
  /** The Spanish label. */
  label: string;
}

/** The part of a JSON Schema the tables read. */
interface Node {
  type?: string;
  title?: string;
  description?: string;
  default?: unknown;
  const?: unknown;
  enum?: readonly unknown[];
  pattern?: string;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  properties?: Readonly<Record<string, Node>>;
  required?: readonly string[];
  items?: Node;
  oneOf?: readonly Node[];
  anyOf?: readonly Node[];
}

/** A node read in both languages: the same shape, with the Spanish labels and the English help. */
interface Pair {
  es: Node;
  en: Node;
}

/** A document: a table, the hint namespace of its fields, and the top-level keys it leaves out. */
interface Document {
  id: string;
  collection: string;
  node: Node;
  skip: readonly string[];
  /** The table of the local products, when this one lists only the fields it adds to them. */
  beyond?: string;
}

/**
 * Stand-ins for what a site passes in: a picture, a product link and a category link. Each has a pattern that
 * names it, so the table can say which one a field is.
 */
const NAMED = {
  image: '^image$',
  product: '^product$',
  category: '^category$',
} as const;

const NAMED_TYPE = new Map<string, string>([
  [NAMED.image, 'image'],
  [NAMED.product, 'product'],
  [NAMED.category, 'category'],
]);

const image = () => z.string().regex(new RegExp(NAMED.image));
const refs: CatalogRefs = {
  product: z.string().regex(new RegExp(NAMED.product)),
  category: z.string().regex(new RegExp(NAMED.category)),
};

/** The keys every item of a list of sections has; the rest belong to the section type. */
const SECTION_KEYS = ['type', 'hidden', 'anchor'] as const;

/** The help of a link or a picture, used only for its children: the group's own text is not listed. */
const LINK_FIELD = {
  es: ['Enlace', 'Botón o enlace.'],
  en: 'A button or a link.',
} as const;
const PICTURE_FIELD = {
  es: ['Imagen', 'Una imagen.'],
  en: 'A picture.',
} as const;

function jsonOf(schema: z.ZodType): Node {
  return z.toJSONSchema(schema, { io: 'input', reused: 'inline' }) as Node;
}

function branchesOf(node: Node): readonly Node[] {
  return node.oneOf ?? node.anyOf ?? [];
}

function isLink(node: Node): boolean {
  const keys = Object.keys(node.properties ?? {});
  return keys.length === 2 && keys.includes('label') && keys.includes('href');
}

function isMoney(node: Node): boolean {
  const keys = Object.keys(node.properties ?? {});
  return keys.includes('amount') && keys.includes('currency');
}

/** A group: an object whose fields are listed under it. A link or a money amount is one field. */
function isGroup(node: Node): boolean {
  return (
    node.type === 'object' &&
    node.properties !== undefined &&
    !isLink(node) &&
    !isMoney(node)
  );
}

/**
 * The bounds of a number or a list, as the table writes them: `1 to 3`, `≥ 1`, `≤ 6`. The safe integer range is
 * the schema's bound for a plain integer, not a limit an editor meets, so it is left out.
 */
function range(min: number | undefined, max: number | undefined): string {
  const bottom = min === -Number.MAX_SAFE_INTEGER ? undefined : min;
  const top = max === Number.MAX_SAFE_INTEGER ? undefined : max;
  if (bottom !== undefined && top !== undefined) return `${bottom} to ${top}`;
  if (bottom !== undefined) return `≥ ${bottom}`;
  if (top !== undefined) return `≤ ${top}`;
  return '';
}

/** The type a single field has. A list's type is its items'; see `typeOf`. */
function typeOf(node: Node): string {
  const named = node.pattern ? NAMED_TYPE.get(node.pattern) : undefined;
  if (named) return named;
  if (node.const !== undefined) return 'choice';
  if (node.enum) return `choice: ${node.enum.map(String).join(', ')}`;
  if (node.type === 'boolean') return 'yes/no';
  if (node.type === 'integer' || node.type === 'number') {
    const bounds = range(node.minimum, node.maximum);
    return bounds ? `${node.type} ${bounds}` : node.type;
  }
  if (isMoney(node)) return 'money';
  if (isLink(node)) return 'link';
  if (node.type === 'object') return 'group';
  return 'text';
}

/** The type of a list, with its items' type and how many it takes. */
function listTypeOf(node: Node): string {
  const items = node.items ?? {};
  const itemType = branchesOf(items).length > 0 ? 'section' : typeOf(items);
  const count = range(node.minItems, node.maxItems);
  return `list of ${itemType}${count ? ` (${count})` : ''}`;
}

/**
 * The default in code quotes: `yes` and `no` for a switch, `""` for an empty text. A group's default is an
 * object of its own fields' defaults, which its fields already show, so it is left out.
 */
function fallbackOf(node: Node): string {
  const value = node.default;
  if (value === undefined || isGroup(node)) return '';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  const shown =
    typeof value === 'string' ? value || '""' : JSON.stringify(value);
  return `\`${shown}\``;
}

/** The label: the schema title; a list also names its items, as the CMS's add button does. */
function labelOf(node: Node): string {
  const title = node.title ?? '';
  const item = node.items?.title;
  return item ? `${title} (each one: ${item})` : title;
}

function joinKey(prefix: string, name: string): string {
  return prefix === '' ? name : `${prefix}.${name}`;
}

function child(pair: Pair, name: string): Pair {
  return {
    es: pair.es.properties?.[name] ?? {},
    en: pair.en.properties?.[name] ?? {},
  };
}

function isRequired(node: Node, name: string): boolean {
  return node.required?.includes(name) ?? false;
}

/** Whether a hint hides the field, or a group it is in: the hint `settings.aria` hides `aria.logo`. */
function isHidden(
  hidden: ReadonlySet<string>,
  collection: string,
  hint: string,
): boolean {
  const parts = hint.split('.');
  return parts.some((_, index) =>
    hidden.has(`${collection}.${parts.slice(0, index + 1).join('.')}`),
  );
}

interface Scope {
  collection: string;
  hidden: ReadonlySet<string>;
}

function rowOf(
  pair: Pair,
  key: string,
  hint: string,
  required: boolean,
  scope: Scope,
  type: string,
): FieldRow {
  return {
    key,
    hint,
    type,
    required,
    fallback: fallbackOf(pair.es),
    hidden: isHidden(scope.hidden, scope.collection, hint),
    help: pair.en.description ?? '',
    label: labelOf(pair.es),
  };
}

/** Adds the rows of one field: a list, a group with its fields, or a single value. */
function addField(
  pair: Pair,
  key: string,
  hint: string,
  required: boolean,
  scope: Scope,
  out: FieldRow[],
): void {
  const { es } = pair;
  if (es.type === 'array' && es.items) {
    out.push(rowOf(pair, key, hint, required, scope, listTypeOf(es)));
    const items = {
      es: es.items,
      en: pair.en.items ?? {},
    };
    if (branchesOf(es.items).length > 0) {
      addSections(items, key, hint, scope, out);
    } else if (isGroup(es.items)) {
      addChildren(items, `${key}[]`, `${hint}[]`, scope, out);
    } else if (items.en.description) {
      // An item of its own (a packshot, a product) with help: the item gets a row.
      out.push(
        rowOf(items, `${key}[]`, `${hint}[]`, false, scope, typeOf(es.items)),
      );
    }
    return;
  }
  out.push(rowOf(pair, key, hint, required, scope, typeOf(es)));
  if (isGroup(es)) addChildren(pair, key, hint, scope, out);
}

/** Adds the fields of an object, one row each, in the order of the schema. */
function addChildren(
  pair: Pair,
  key: string,
  hint: string,
  scope: Scope,
  out: FieldRow[],
  skip: readonly string[] = [],
): void {
  for (const name of Object.keys(pair.es.properties ?? {})) {
    if (skip.includes(name)) continue;
    addField(
      child(pair, name),
      joinKey(key, name),
      joinKey(hint, name),
      isRequired(pair.es, name),
      scope,
      out,
    );
  }
}

/**
 * The items of a list of section types (a union on `type`): the keys they share are listed once, as
 * `sections[].name`; then each type gets a row of its own, and its fields under its name (`hero.eyebrow`).
 */
function addSections(
  items: Pair,
  key: string,
  hint: string,
  scope: Scope,
  out: FieldRow[],
): void {
  const esBranches = branchesOf(items.es);
  const enBranches = branchesOf(items.en);
  const branches = esBranches.map((es, index) => ({
    es,
    en: enBranches[index] ?? {},
  }));
  const itemKey = `${key}[]`;
  const itemHint = `${hint}[]`;
  for (const name of SECTION_KEYS) {
    const owner = branches.find((branch) => branch.es.properties?.[name]);
    if (!owner) continue;
    addField(
      child(owner, name),
      joinKey(itemKey, name),
      joinKey(itemHint, name),
      isRequired(owner.es, name),
      scope,
      out,
    );
  }
  for (const branch of branches) {
    const type = String(branch.es.properties?.type?.const);
    out.push(rowOf(branch, type, itemHint, false, scope, 'group'));
    addChildren(branch, type, itemHint, scope, out, SECTION_KEYS);
  }
}

/** The rows of one document: the fields of its root object, in order, without the top-level keys it skips. */
function rowsOf(pair: Pair, scope: Scope, skip: readonly string[]): FieldRow[] {
  const out: FieldRow[] = [];
  addChildren(pair, '', '', scope, out, skip);
  return out;
}

/** The documents of one language: the catalog, the information pages, the pages and the settings groups. */
function documents(language: Language, sku: SkuSettings): Document[] {
  const catalog = catalogSchemas({
    imageSrc: image(),
    categoryRef: refs.category,
    sku,
    priceSource: 'variants',
    language,
  });
  const pages = pageSchemas(image, language, refs);
  const shared = sharedFields(language);
  const pageBranch = jsonOf(pagesSchema(image, language, refs));
  const home: Node = branchesOf(pageBranch)[0] ?? {};
  const link = jsonOf(shared.link(LINK_FIELD));
  const picture = jsonOf(shared.picture(image, PICTURE_FIELD));
  const sharedNode: Node = {
    type: 'object',
    properties: {
      template: home.properties?.template ?? {},
      meta: home.properties?.meta ?? {},
      '….label': link.properties?.label ?? {},
      '….href': link.properties?.href ?? {},
      '….src': picture.properties?.src ?? {},
      '….alt': picture.properties?.alt ?? {},
    },
    required: ['template', 'meta', '….label', '….href', '….src'],
  };
  const settings = branchesOf(jsonOf(settingsSchema(language)));
  return [
    { id: 'shared', collection: 'pages', node: sharedNode, skip: [] },
    {
      id: 'products',
      collection: 'products',
      node: jsonOf(catalog.product),
      skip: [],
    },
    // Each catalog source registered in ../commerce/sources.ts: the fields it adds to the products.
    ...REMOTE_SOURCES.map((source) => ({
      id: `products-${source.name}`,
      collection: 'products',
      node: jsonOf(
        catalogSchemas({ ...source.schema(image), language }).product,
      ),
      skip: [],
      beyond: 'products',
    })),
    {
      id: 'categories',
      collection: 'categories',
      node: jsonOf(catalog.category),
      skip: [],
    },
    {
      id: 'info',
      collection: 'info',
      node: jsonOf(infoSchema(language)),
      skip: [],
    },
    ...Object.entries(pages).map(([name, schema]) => ({
      id: `page-${name}`,
      collection: 'pages',
      node: jsonOf(schema),
      skip: ['meta'],
    })),
    ...settings.map((node) => ({
      id: `settings-${String(node.properties?.kind?.const)}`,
      collection: 'settings',
      node,
      skip: ['kind'],
    })),
  ];
}

/** The hints that hide a field, as `collection.path` keys. */
function hiddenHints(uiHints: UiHints): ReadonlySet<string> {
  return new Set(
    Object.entries(uiHints).flatMap(([key, hint]) =>
      hint.hidden ? [key] : [],
    ),
  );
}

/** A cell of the table: one line, with a pipe and a backslash escaped and angle brackets written out, so Markdown shows them. */
function cell(text: string): string {
  return text
    .replace(/\s*\n\s*/g, ' ')
    .replace(/[\\|]/g, '\\$&')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** A table in Markdown: the key, type, required, default, hidden, Explanation and Spanish label of each row. */
export function tableOf(rows: readonly FieldRow[]): string {
  const lines = rows.map(
    (row) =>
      `| \`${row.key}\` | ${cell(row.type)} | ${row.required ? '✓' : '–'} | ${row.fallback} | ${row.hidden ? 'yes' : ''} | ${cell(row.help)} | ${cell(row.label) || '–'} |`,
  );
  return [
    '| Key | Type | Req. | Default | Hidden | Explanation | Etiqueta (ES) |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...lines,
  ].join('\n');
}

/**
 * The rows of a document from its schema in both languages. Exported for the tests, which build small
 * schemas of their own; the real tables come from renderContentModel.
 */
export function documentRows(
  spanish: z.ZodType,
  english: z.ZodType,
  options: { collection: string; hidden?: UiHints; skip?: readonly string[] },
): FieldRow[] {
  return rowsOf(
    { es: jsonOf(spanish), en: jsonOf(english) },
    {
      collection: options.collection,
      hidden: hiddenHints(options.hidden ?? {}),
    },
    options.skip ?? [],
  );
}

/**
 * Every generated table of docs/content-model.md, by the id of its mark. The same schemas in both languages
 * give the English help and the Spanish label; the hints in anangke.json give the hidden fields, and the SKU
 * settings of src/data/settings/sku.json give the catalog's SKU format.
 */
export function renderContentModel(
  uiHints: UiHints,
  sku: SkuSettings,
): Map<string, string> {
  const hidden = hiddenHints(uiHints);
  const english = new Map(documents('en', sku).map((doc) => [doc.id, doc]));
  const rows = new Map<string, FieldRow[]>();
  for (const spanish of documents('es', sku)) {
    const twin = english.get(spanish.id);
    if (!twin) throw new Error(`no English schema for the table ${spanish.id}`);
    const known = new Set(
      (rows.get(spanish.beyond ?? '') ?? []).map((row) => row.key),
    );
    rows.set(
      spanish.id,
      rowsOf(
        { es: spanish.node, en: twin.node },
        { collection: spanish.collection, hidden },
        spanish.skip,
      ).filter((row) => !known.has(row.key)),
    );
  }
  return new Map([...rows].map(([id, list]) => [id, tableOf(list)]));
}

/**
 * The document with each generated table put between its marks, `<!-- content-model:<id> -->` and
 * `<!-- /content-model:<id> -->`. A table with no mark in the document is an error: a new table needs its place.
 */
export function spliceTables(
  doc: string,
  tables: ReadonlyMap<string, string>,
): string {
  let out = doc;
  for (const [id, table] of tables) {
    const start = `<!-- content-model:${id} -->`;
    const end = `<!-- /content-model:${id} -->`;
    const from = out.indexOf(start);
    const to = out.indexOf(end);
    if (from < 0 || to < from) {
      throw new Error(
        `docs/content-model.md has no place for the table ${id}: add ${start} and ${end} where it goes`,
      );
    }
    out = `${out.slice(0, from + start.length)}\n\n${table}\n\n${out.slice(to)}`;
  }
  return out;
}
